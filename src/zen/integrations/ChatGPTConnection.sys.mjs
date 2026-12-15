// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/.

import { HttpServer } from "chrome://remote/content/server/httpd.sys.mjs";
import { createAuthorization } from "resource:///modules/zen/integrations/ChatGPTAuthorization.sys.mjs";

const ISSUER = "https://auth.openai.com";
const API = "https://api.openai.com/v1";
const SESSION = "aid.chatgpt.connection";
const CLIENT = "aid.chatgpt.clientId";
const SHARING = "chatgpt.tokens.use.direct";

function vault() {
  return Cc["@mozilla.org/security/sdr;1"].getService(Ci.nsISecretDecoderRing);
}

async function readSession() {
  const value = Services.prefs.getStringPref(SESSION, "");
  if (!value) {
    return null;
  }
  const [json] = await vault().asyncDecryptStrings([value]);
  return JSON.parse(json);
}

async function storeSession(session) {
  const [encrypted] = await vault().asyncEncryptStrings([
    JSON.stringify(session),
  ]);
  Services.prefs.setStringPref(SESSION, encrypted);
}

function state(session) {
  if (!session) {
    return "disconnected";
  }
  if (!session.sharing) {
    return "denied";
  }
  return session.expires > Date.now() && session.access
    ? "connected"
    : "expired";
}

function decode(part) {
  return ChromeUtils.base64URLDecode(part, { padding: "ignore" });
}

async function verifyIdentity(jwt, keys, client, nonce) {
  const parts = jwt.split(".");
  const json = part => JSON.parse(new TextDecoder().decode(decode(part)));
  const header = json(parts[0]);
  const claims = json(parts[1]);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const now = Date.now() / 1000;
  const matches = keys.filter(
    key =>
      key.kid === header.kid &&
      key.kty === "RSA" &&
      (!key.alg || key.alg === "RS256") &&
      (!key.use || key.use === "sig")
  );
  if (
    parts.length !== 3 ||
    header.alg !== "RS256" ||
    !header.kid ||
    matches.length !== 1 ||
    claims.iss !== ISSUER ||
    !audiences.includes(client) ||
    ((audiences.length > 1 || claims.azp !== undefined) &&
      claims.azp !== client) ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now ||
    claims.nonce !== nonce ||
    !Number.isFinite(claims.iat) ||
    claims.iat > now + 60 ||
    (claims.nbf !== undefined &&
      (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) ||
    typeof claims.sub !== "string" ||
    !claims.sub
  ) {
    throw new Error("Invalid ChatGPT identity");
  }
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey(
    "jwk",
    matches[0],
    algorithm,
    false,
    ["verify"]
  );
  if (
    !(await crypto.subtle.verify(
      algorithm,
      key,
      decode(parts[2]),
      new TextEncoder().encode(parts.slice(0, 2).join("."))
    ))
  ) {
    throw new Error("Invalid ChatGPT signature");
  }
  return claims.sub;
}

async function authorize(client, reconsent, open, signal) {
  const server = new HttpServer();
  server.start(-1);
  try {
    const attempt = await createAuthorization(
      server.identity.primaryPort,
      client
    );
    const url = new URL(attempt.url);
    if (reconsent) {
      url.searchParams.set("prompt", "consent");
    }
    return await new Promise((resolve, reject) => {
      signal.throwIfAborted();
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
      server.registerPrefixHandler("/", (req, res) =>
        res.setStatusLine(req.httpVersion, 404, "Not Found")
      );
      server.registerPathHandler("/auth/callback", (req, res) => {
        if (req.method !== "GET" || req.host !== "127.0.0.1") {
          res.setStatusLine(req.httpVersion, 400, "Bad Request");
          return;
        }
        const params = new URLSearchParams(req.queryString);
        if (
          params.getAll("state").length !== 1 ||
          params.get("state") !== url.searchParams.get("state")
        ) {
          res.setStatusLine(req.httpVersion, 400, "Unexpected callback");
          return;
        }
        try {
          const result = attempt.acceptCallback(
            url.searchParams.get("redirect_uri") + "?" + req.queryString
          );
          res.setHeader("Cache-Control", "no-store", false);
          res.setHeader("Referrer-Policy", "no-referrer", false);
          res.setHeader("Content-Type", "text/plain; charset=utf-8", false);
          res.write(
            "Open the + menu in the sidebar and choose Open agent to continue."
          );
          resolve(result);
        } catch (error) {
          res.setStatusLine(req.httpVersion, 400, "Invalid callback");
          reject(error);
        }
      });
      open(url.href);
    });
  } finally {
    await server.stop();
  }
}

export const ChatGPTConnection = {
  busy: false,

  request(url, options) {
    return fetch(url, {
      ...options,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
    });
  },

  async status() {
    return state(await readSession());
  },

  async signIn(open, signal) {
    if (this.busy) {
      throw new Error("ChatGPT is busy");
    }
    this.busy = true;
    try {
      const previous = await readSession();
      const client = Services.prefs.getStringPref(CLIENT, "") || undefined;
      const result = await authorize(
        client,
        previous?.sharing === false,
        open,
        signal
      );
      if (result.denied) {
        await storeSession({ subject: previous?.subject, sharing: false });
        return "denied";
      }
      Services.prefs.setStringPref(CLIENT, result.clientId);
      const response = await this.request(
        ISSUER + "/api/accounts/oauth/token",
        { method: "POST", body: result.form, signal }
      );
      if (!response.ok) {
        throw new Error("ChatGPT token exchange failed");
      }
      const token = await response.json();
      const jwks = await this.request(ISSUER + "/.well-known/jwks.json", {
        signal,
      });
      if (!jwks.ok) {
        throw new Error("ChatGPT identity keys unavailable");
      }
      const subject = await verifyIdentity(
        token.id_token,
        (await jwks.json()).keys,
        result.clientId,
        result.nonce
      );
      if (previous?.subject && previous.subject !== subject) {
        throw new Error("ChatGPT account changed");
      }
      const sharing =
        typeof token.scope === "string" &&
        token.scope.split(/\s+/).includes(SHARING);
      if (
        sharing &&
        (typeof token.access_token !== "string" ||
          !token.access_token ||
          token.token_type?.toLowerCase() !== "bearer" ||
          !Number.isFinite(token.expires_in) ||
          token.expires_in <= 0)
      ) {
        throw new Error("Invalid ChatGPT access token");
      }
      const session = {
        subject,
        sharing,
        access: sharing ? token.access_token : null,
        expires: Date.now() + token.expires_in * 1000,
      };
      await storeSession(session);
      return state(session);
    } finally {
      this.busy = false;
    }
  },

  async send(message, signal) {
    if (this.busy || !message.trim()) {
      throw new Error("ChatGPT request unavailable");
    }
    this.busy = true;
    try {
      const session = await readSession();
      if (state(session) !== "connected") {
        throw new Error("ChatGPT plan permission required");
      }
      const headers = { Authorization: "Bearer " + session.access };
      const check = async response => {
        if (response.status === 401 || response.status === 403) {
          await storeSession({ ...session, access: null, expires: 0 });
          throw new Error(response.status === 403 ? "unavailable" : "expired");
        }
        if (!response.ok) {
          throw new Error(
            response.status === 429 ? "usage-limit" : "request-failed"
          );
        }
        return response;
      };
      const catalog = await check(
        await this.request(API + "/models", { headers, signal })
      );
      const model = (await catalog.json()).models.find(
        item => item.visibility === "list" && item.slug
      );
      if (!model) {
        throw new Error("No eligible ChatGPT model");
      }
      const response = await check(
        await this.request(API + "/responses", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({
            model: model.slug,
            input: [{ role: "user", content: message }],
            store: false,
            stream: true,
          }),
        })
      );
      for (const line of (await response.text()).split(/\r?\n/)) {
        if (!line.startsWith("data:")) {
          continue;
        }
        const data = line.slice(5).trim();
        if (data === "[DONE]") {
          break;
        }
        const event = JSON.parse(data);
        if (
          event.type === "response.completed" &&
          event.response?.status === "completed"
        ) {
          const reply = event.response.output
            .flatMap(item => item.content ?? [])
            .filter(item => item.type === "output_text")
            .map(item => item.text)
            .join("");
          if (reply.trim()) {
            return reply;
          }
        }
        if (
          ["response.failed", "error", "response.incomplete"].includes(
            event.type
          )
        ) {
          break;
        }
      }
      throw new Error("Incomplete ChatGPT response");
    } finally {
      this.busy = false;
    }
  },
};
