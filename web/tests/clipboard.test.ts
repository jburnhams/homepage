// The clipboard rules, against a stand-in for noVNC's events and the browser's clipboard (jsdom has none).
import { afterEach, describe, expect, it, vi } from "vitest";
import type RFB from "@novnc/novnc";
import { followClipboard } from "@/lib/clipboard";

function setUp(permission: "granted" | "prompt", local: string) {
  const browser = { readText: vi.fn(async () => local), writeText: vi.fn(async () => {}) };
  vi.stubGlobal("navigator", { clipboard: browser, permissions: { query: async () => ({ state: permission }) } });
  const client = Object.assign(new EventTarget(), { clipboardPasteFrom: vi.fn() });
  const onCopied = vi.fn();
  const stop = followClipboard(client as unknown as RFB, onCopied);
  return { browser, client, onCopied, stop };
}
const settle = () => new Promise((resolve) => setTimeout(resolve));
afterEach(() => vi.unstubAllGlobals());

describe("the clipboard", () => {
  it("takes what is copied on the machine", async () => {
    const { browser, client, onCopied, stop } = setUp("prompt", "");
    client.dispatchEvent(new CustomEvent("clipboard", { detail: { text: "from there" } }));
    expect(onCopied).toHaveBeenCalledWith("from there");
    expect(browser.writeText).toHaveBeenCalledWith("from there");
    stop();
  });

  it("sends this device's clipboard on coming back to the page, once", async () => {
    const { client, stop } = setUp("granted", "from here");
    window.dispatchEvent(new Event("focus"));
    await settle();
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(client.clipboardPasteFrom.mock.calls).toEqual([["from here"]]);
    stop();
  });

  it("does not read without permission, which would prompt", async () => {
    const { browser, stop } = setUp("prompt", "secret");
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(browser.readText).not.toHaveBeenCalled();
    stop();
  });
});
