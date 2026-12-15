// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/.

import { ZenUIComponent } from "resource:///modules/zen/ui/ZenUIComponent.sys.mjs";
import { PrivateBrowsingUtils } from "resource://gre/modules/PrivateBrowsingUtils.sys.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  ChatGPTConnection:
    "resource:///modules/zen/integrations/ChatGPTConnection.sys.mjs",
});

export class ChatGPTPanel extends ZenUIComponent {
  #operation = null;

  element(id) {
    return this.document.getElementById("aid-agent-" + id);
  }

  init() {
    const menu = this.element("open");
    if (PrivateBrowsingUtils.isWindowPrivate(this.window)) {
      menu.hidden = true;
      return;
    }
    menu.addEventListener("command", () => {
      this.element("panel").openPopup(
        this.document.getElementById("zen-create-new-button"),
        "before_start"
      );
    });
    this.element("panel").addEventListener("popupshowing", () =>
      this.refresh()
    );
    this.element("connect").addEventListener("click", () => this.run(true));
    this.element("send").addEventListener("click", () => this.run(false));
    this.element("usage").addEventListener("click", () =>
      this.openTab("https://chatgpt.com/settings/usage")
    );
  }

  openTab(url) {
    this.window.openTrustedLinkIn(url, "tab");
  }

  uninit() {
    this.#operation?.abort();
  }

  async refresh(feedback) {
    const status = await lazy.ChatGPTConnection.status().catch(() => "error");
    if (this.window.closed) {
      return;
    }
    const busy = !!this.#operation;
    this.element("connect").disabled = busy;
    this.element("connect").hidden = status === "connected";
    this.element("message").disabled = busy || status !== "connected";
    this.element("send").disabled = this.element("message").disabled;
    this.document.l10n.setAttributes(
      this.element("status"),
      "aid-agent-" + (feedback || (busy ? "waiting" : status))
    );
  }

  async run(connect) {
    if (
      this.#operation ||
      (!connect && !this.element("message").value.trim())
    ) {
      return;
    }
    const controller = new AbortController();
    this.#operation = controller;
    const release = this.window.setTimeout(
      () => controller.abort(),
      connect ? 300000 : 90000
    );
    let feedback;
    try {
      await this.refresh();
      this.element("reply").textContent = "";
      if (connect) {
        await lazy.ChatGPTConnection.signIn(
          url => this.openTab(url),
          controller.signal
        );
      } else {
        this.element("reply").textContent = await lazy.ChatGPTConnection.send(
          this.element("message").value.trim(),
          controller.signal
        );
      }
    } catch (err) {
      feedback = ["usage-limit", "expired", "unavailable"].includes(err.message)
        ? err.message
        : "error";
    } finally {
      this.window.clearTimeout(release);
      this.#operation = null;
      if (!this.window.closed) {
        await this.refresh(feedback);
      }
    }
  }
}
