// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/.

const HOST_PREF = "aid.chatgpt.hostId";
const NEW_CLIENT = "dynamic_agent_client";
const RESOURCE = "https://api.openai.com/v1";

function getHostId() {
  let id = Services.prefs.getStringPref(HOST_PREF, "");
  if (!id) {
    id = "urn:uuid:" + Services.uuid.generateUUID().toString().slice(1, -1);
    Services.prefs.setStringPref(HOST_PREF, id);
  }
  return id;
}

function base64url(bytes) {
  return ChromeUtils.base64URLEncode(bytes, { pad: false });
}

function randomValue() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

// The caller owns the loopback listener and keeps this attempt in the parent process.
export async function createAuthorization(port, clientId = NEW_CLIENT) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError("Invalid loopback port");
  }
  const redirectURI = `http://127.0.0.1:${port}/auth/callback`;
  const state = randomValue();
  const nonce = randomValue();
  const verifier = randomValue();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  const url = new URL("https://auth.openai.com/api/accounts/authorize");
  url.search = new URLSearchParams({
    client_id: clientId,
    ext_agent_host_id: getHostId(),
    response_type: "code",
    redirect_uri: redirectURI,
    scope:
      "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct",
    resource: RESOURCE,
    state,
    nonce,
    code_challenge_method: "S256",
    code_challenge: base64url(digest),
  }).toString();
  if (clientId === NEW_CLIENT) {
    url.searchParams.set("agent_name_hint", "Agentic Interface for Dorks");
  }

  let consumed = false;
  return {
    url: url.href,
    acceptCallback(callbackURL) {
      const callback = new URL(callbackURL);
      const params = callback.searchParams;
      if (
        consumed ||
        callback.origin + callback.pathname !== redirectURI ||
        params.getAll("state").length !== 1 ||
        params.get("state") !== state
      ) {
        throw new Error("Unexpected ChatGPT sign-in callback");
      }
      consumed = true;
      if (params.has("error")) {
        if (params.get("error") === "access_denied") {
          return { denied: true };
        }
        throw new Error("ChatGPT sign-in failed");
      }
      const issuedId = params.get("client_id") ?? clientId;
      if (
        !issuedId ||
        issuedId === NEW_CLIENT ||
        (clientId !== NEW_CLIENT && issuedId !== clientId) ||
        params.getAll("client_id").length > 1 ||
        params.getAll("code").length !== 1 ||
        !params.get("code")
      ) {
        throw new Error("Invalid ChatGPT registration");
      }
      return {
        denied: false,
        clientId: issuedId,
        nonce,
        form: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: issuedId,
          code: params.get("code"),
          code_verifier: verifier,
          redirect_uri: redirectURI,
          resource: RESOURCE,
        }),
      };
    },
  };
}
