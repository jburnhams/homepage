// The machine's clipboard and this device's, kept in step as far as the browser allows without a click.
import type RFB from "@novnc/novnc";

/** Whether reading is already allowed, so that doing it unasked shows no prompt. Only Chromium can say. */
async function mayRead(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: "clipboard-read" as PermissionName });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/**
 * What is copied on the machine goes to `onCopied` and, where the browser allows, to this device's clipboard. Coming
 * back to the page sends this device's clipboard the other way, so that the paste keys just work. Returns the undo.
 */
export function followClipboard(client: RFB, onCopied: (text: string) => void): () => void {
  // What both sides already hold, so that it is not sent back where it came from.
  let shared: string | undefined;
  const fromMachine = (event: Event) => {
    const { text } = (event as CustomEvent<{ text: string }>).detail;
    shared = text;
    onCopied(text);
    // Refused without a recent click in some browsers: the "Copy from screen" button is there for them.
    void navigator.clipboard?.writeText(text).catch(() => {});
  };
  const toMachine = async () => {
    if (!(await mayRead())) return;
    const text = await navigator.clipboard.readText().catch(() => "");
    if (!text || text === shared) return;
    shared = text;
    client.clipboardPasteFrom(text);
  };
  const onFocus = () => void toMachine();
  client.addEventListener("clipboard", fromMachine);
  // The server says it takes UTF-8 just after connecting, and noVNC has no event for that: sent any sooner, text goes
  // as Latin-1 and anything outside it arrives broken.
  let timer: number | undefined;
  const onConnect = () => {
    timer = window.setTimeout(onFocus, 1000);
  };
  client.addEventListener("connect", onConnect);
  window.addEventListener("focus", onFocus);
  return () => {
    client.removeEventListener("clipboard", fromMachine);
    client.removeEventListener("connect", onConnect);
    window.clearTimeout(timer);
    window.removeEventListener("focus", onFocus);
  };
}
