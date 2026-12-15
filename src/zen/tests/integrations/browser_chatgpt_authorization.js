/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

add_task(async function test_chatgpt_authorization() {
  const { createAuthorization } = ChromeUtils.importESModule(
    "resource:///modules/zen/integrations/ChatGPTAuthorization.sys.mjs"
  );
  await SpecialPowers.pushPrefEnv({ set: [["aid.chatgpt.hostId", ""]] });
  const first = await createAuthorization(1455);
  const params = new URL(first.url).searchParams;
  Assert.equal(params.get("client_id"), "dynamic_agent_client");
  Assert.ok(
    params.get("scope").split(" ").includes("chatgpt.tokens.use.direct")
  );
  const callback = new URL(params.get("redirect_uri"));
  callback.search = new URLSearchParams({
    code: "fixture",
    client_id: "issued",
    state: "wrong",
  });
  Assert.throws(() => first.acceptCallback(callback), /Unexpected/);
  callback.searchParams.set("state", params.get("state"));
  const { form, nonce } = first.acceptCallback(callback);
  Assert.equal(form.get("client_id"), "issued");
  Assert.equal(nonce, params.get("nonce"));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(form.get("code_verifier"))
  );
  Assert.equal(
    ChromeUtils.base64URLEncode(digest, { pad: false }),
    params.get("code_challenge")
  );
  Assert.throws(() => first.acceptCallback(callback), /Unexpected/);

  const second = await createAuthorization(1456, "issued");
  const next = new URL(second.url).searchParams;
  Assert.equal(next.get("ext_agent_host_id"), params.get("ext_agent_host_id"));
  Assert.notEqual(next.get("state"), params.get("state"));
  Assert.notEqual(next.get("nonce"), nonce);
  Assert.ok(!next.has("agent_name_hint"));
  const denied = new URL(next.get("redirect_uri"));
  denied.search = new URLSearchParams({
    state: next.get("state"),
    error: "access_denied",
  });
  Assert.deepEqual(second.acceptCallback(denied), { denied: true });
});

add_task(async function test_panel_checks_granted_plan_scope() {
  const { ChatGPTConnection } = ChromeUtils.importESModule(
    "resource:///modules/zen/integrations/ChatGPTConnection.sys.mjs"
  );
  await SpecialPowers.pushPrefEnv({
    set: [
      ["aid.chatgpt.connection", ""],
      ["aid.chatgpt.clientId", ""],
      ["aid.chatgpt.hostId", ""],
    ],
  });
  const key = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const jwk = await crypto.subtle.exportKey("jwk", key.publicKey);
  const encode = bytes => ChromeUtils.base64URLEncode(bytes, { pad: false });
  const segment = value =>
    encode(new TextEncoder().encode(JSON.stringify(value)));
  const sandbox = sinon.createSandbox();
  const panel = document.getElementById("aid-agent-panel");
  registerCleanupFunction(() => {
    sandbox.restore();
    panel.hidePopup();
  });
  let attempt;
  let granted = "openid profile";
  let inference = 0;
  let exchanges = 0;
  sandbox.stub(window, "openTrustedLinkIn").callsFake(url => {
    attempt = new URL(url);
  });
  sandbox.stub(ChatGPTConnection, "request").callsFake(async (url, options) => {
    if (url.endsWith("/oauth/token")) {
      exchanges++;
      const now = Math.floor(Date.now() / 1000);
      const signed =
        segment({ alg: "RS256", kid: "fixture" }) +
        "." +
        segment({
          iss: "https://auth.openai.com",
          aud: "issued",
          sub: "sample-account",
          iat: now,
          exp: now + 600,
          nonce: attempt.searchParams.get("nonce"),
        });
      const signature = await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        key.privateKey,
        new TextEncoder().encode(signed)
      );
      return Response.json({
        id_token: signed + "." + encode(signature),
        access_token: "fixture",
        token_type: "Bearer",
        expires_in: 600,
        scope: granted,
      });
    }
    if (url.endsWith("jwks.json")) {
      return Response.json({ keys: [{ ...jwk, kid: "fixture" }] });
    }
    Assert.equal(options.headers.Authorization, "Bearer fixture");
    inference++;
    if (url.endsWith("/models")) {
      return Response.json({
        models: [{ slug: "fixture-model", visibility: "list" }],
      });
    }
    Assert.equal(url, "https://api.openai.com/v1/responses");
    Assert.equal(JSON.parse(options.body).input[0].content, "Hello");
    return new Response(
      'data: {"type":"response.completed","response":{"status":"completed","output":[{"content":[{"type":"output_text","text":"Hello back"}]}]}}\n\n'
    );
  });
  const el = id => document.getElementById("aid-agent-" + id);
  const shown = BrowserTestUtils.waitForEvent(panel, "popupshown");
  el("open").doCommand();
  await shown;
  async function connect(cancel, expected) {
    attempt = null;
    el("connect").click();
    await TestUtils.waitForCondition(
      () => attempt,
      "Panel opened ChatGPT authorization"
    );
    const callback = new URL(attempt.searchParams.get("redirect_uri"));
    callback.searchParams.set("state", attempt.searchParams.get("state"));
    if (cancel) {
      callback.searchParams.set("error", "access_denied");
    } else {
      callback.searchParams.set("client_id", "issued");
      callback.searchParams.set("code", "fixture");
      callback.searchParams.set("scope", "chatgpt.tokens.use.direct");
    }
    const response = await fetch(callback.href);
    Assert.equal(
      response.status,
      200,
      "The loopback listener accepted the callback"
    );
    await TestUtils.waitForCondition(
      () =>
        !el("connect").disabled &&
        el("status").getAttribute("data-l10n-id") === "aid-agent-" + expected,
      "Panel shows " + expected
    );
  }
  await connect(true, "denied");
  Assert.equal(exchanges, 0, "Cancelling skips token exchange");
  Assert.ok(el("send").disabled);
  const hidden = BrowserTestUtils.waitForEvent(panel, "popuphidden");
  panel.hidePopup();
  await hidden;
  const reopened = BrowserTestUtils.waitForEvent(panel, "popupshown");
  el("open").doCommand();
  await reopened;
  await TestUtils.waitForCondition(
    () =>
      el("status").textContent.includes("permission to use your ChatGPT plan"),
    "The panel explains the missing permission after reopening"
  );
  Assert.ok(el("send").disabled);
  await connect(false, "denied");
  Assert.ok(el("message").disabled);
  Assert.ok(el("send").disabled);
  Assert.equal(await ChatGPTConnection.status(), "denied");
  await Assert.rejects(ChatGPTConnection.send("Hello"), /permission/);
  Assert.equal(
    inference,
    0,
    "Identity-only sign-in cannot call model endpoints"
  );
  granted += " resource.invoke chatgpt.tokens.use.direct";
  await connect(false, "connected");
  Assert.equal(attempt.searchParams.get("prompt"), "consent");
  Assert.equal(attempt.searchParams.get("client_id"), "issued");
  Assert.ok(!el("send").disabled);
  el("message").value = "Hello";
  el("send").click();
  await TestUtils.waitForCondition(
    () => el("reply").textContent === "Hello back",
    "Panel shows the completed reply"
  );
  Assert.equal(inference, 2);
});
