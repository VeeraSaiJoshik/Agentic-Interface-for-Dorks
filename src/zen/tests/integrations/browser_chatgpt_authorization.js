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
