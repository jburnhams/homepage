// The machine's desktop in the browser: noVNC to wayvnc over a WebSocket the proxy forwards. The page asks for the
// same user name and password a VNC client does, keeps neither, and wayvnc checks them.
import * as React from "react";
import type RFB from "@novnc/novnc";
import { Button, Field, Input, Textarea, Toggle } from "strata-react";
import { followClipboard } from "@/lib/clipboard";
import { connectScreen, KEY, keysFor } from "@/lib/vnc";

type Phase = { name: "form"; error?: string } | { name: "connecting" | "connected" };
type Credentials = { username: string; password: string };

const MODIFIERS = [
  { key: "super", label: "Super" },
  { key: "control", label: "Ctrl" },
  { key: "alt", label: "Alt" },
] as const;
type Modifier = (typeof MODIFIERS)[number]["key"];

/**
 * Let go of the modifiers. noVNC does not know about keys sent with `sendKey`, so it will not release them itself, and
 * the machine would keep them down after we leave. Releasing one that is not held does nothing.
 */
function releaseModifiers(client: RFB) {
  for (const m of MODIFIERS) client.sendKey(KEY[m.key], null, false);
}

export function RemoteScreen({ path }: { path: string }) {
  const [phase, setPhase] = React.useState<Phase>({ name: "form" });
  const [credentials, setCredentials] = React.useState<Credentials | null>(null);
  const [held, setHeld] = React.useState<Modifier[]>([]);
  const [typing, setTyping] = React.useState(false);
  const [copied, setCopied] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const target = React.useRef<HTMLDivElement>(null);
  const frame = React.useRef<HTMLDivElement>(null);
  const typed = React.useRef<HTMLTextAreaElement>(null);
  const before = React.useRef("");
  const rfb = React.useRef<RFB | null>(null);

  React.useEffect(() => {
    if (!credentials || !target.current) return;
    const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`;
    const client = connectScreen(target.current, url, { credentials, shared: true });
    client.scaleViewport = true;
    client.background = "transparent";
    rfb.current = client;
    let connected = false;
    let closed = false;
    let refused: string | undefined;
    const end = (error?: string) => {
      setCredentials(null);
      setHeld([]);
      setTyping(false);
      setCopied(null);
      setNote("");
      setPhase({ name: "form", error });
    };
    const onConnect = () => {
      connected = true;
      setPhase({ name: "connected" });
      client.focus();
    };
    const onRefused = () => {
      refused = "The machine refused that user name and password.";
    };
    const onDisconnect = (event: Event) => {
      closed = true;
      const { clean } = (event as CustomEvent<{ clean: boolean }>).detail;
      end(refused ?? (clean ? undefined : connected ? "The connection to the screen was lost." : "Could not reach the screen. Check that the VNC server is running."));
    };
    const stopClipboard = followClipboard(client, setCopied);
    client.addEventListener("connect", onConnect);
    client.addEventListener("securityfailure", onRefused);
    client.addEventListener("disconnect", onDisconnect);
    return () => {
      client.removeEventListener("disconnect", onDisconnect);
      rfb.current = null;
      stopClipboard();
      if (closed) return; // noVNC logs an error for closing twice
      releaseModifiers(client);
      client.disconnect();
    };
  }, [credentials, path]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPhase({ name: "connecting" });
    setCredentials({ username: String(form.get("username")), password: String(form.get("password")) });
  };

  // A button press takes focus from the desktop, so typing on a real keyboard would go nowhere: give it back.
  // With the typing field open it goes there instead, or the on-screen keyboard would close.
  const toRemote = () => (typing ? typed.current : rfb.current)?.focus();

  /** A modifier is held down on the machine from the moment it is pressed, so it applies to clicks and typed keys too. */
  const hold = (modifier: Modifier, on: boolean) => {
    rfb.current?.sendKey(KEY[modifier], null, on);
    setHeld((h) => (on ? [...h, modifier] : h.filter((x) => x !== modifier)));
    toRemote();
  };

  /** Press and release keys sent from this page, then let go of any held modifier. */
  const press = (keys: number[]) => {
    const client = rfb.current;
    if (!client || keys.length === 0) return;
    for (const k of keys) client.sendKey(k, null);
    for (const m of held) client.sendKey(KEY[m], null, false);
    if (held.length) setHeld([]);
  };
  const tap = (key: number) => {
    press([key]);
    toRemote();
  };

  // The buttons are for browsers that only touch the clipboard on a click; `followClipboard` does what it can unasked.
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      rfb.current?.clipboardPasteFrom(text);
      setNote(text ? "Sent to the screen's clipboard. Paste it there as usual." : "Your clipboard has no text.");
    } catch {
      setNote("The browser did not allow reading your clipboard.");
    }
    toRemote();
  };
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied to your clipboard.");
    } catch {
      setNote("The browser did not allow writing to your clipboard.");
    }
    toRemote();
  };

  /** Saves what is on the screen as a PNG, at the machine's resolution rather than the size drawn here. */
  const screenshot = () => {
    rfb.current?.toBlob((blob) => {
      if (!blob) return setNote("Could not take a screenshot.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      // 2026-12-26T08-52-35: sorts by time, and no colons, which Windows refuses in a file name.
      link.download = `screen-${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.png`;
      link.click();
      URL.revokeObjectURL(link.href);
      setNote(`Saved ${link.download}.`);
    }, "image/png");
    toRemote();
  };

  const onTyped = (event: React.FormEvent<HTMLTextAreaElement>) => {
    const value = event.currentTarget.value;
    press(keysFor(before.current, value));
    before.current = value;
  };

  if (!window.isSecureContext) {
    return <p className="type-body">The screen viewer needs a secure connection to send your password. Open this page over https.</p>;
  }

  const live = phase.name === "connected";
  return (
    <div className="grid gap-4">
      {phase.name !== "connected" && (
        <form onSubmit={submit} className="grid max-w-sm gap-4">
          <Field label="User name" hint="The login of the machine itself, as in a VNC client.">
            <Input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" required />
          </Field>
          <Field label="Password" error={phase.name === "form" ? phase.error : undefined}>
            <Input name="password" type="password" autoComplete="current-password" required />
          </Field>
          <Button type="submit" variant="default" disabled={phase.name === "connecting"} className="justify-self-start">
            {phase.name === "connecting" ? "Connecting…" : "Connect"}
          </Button>
        </form>
      )}
      <div ref={frame} className={live ? "grid content-start gap-2 overflow-auto bg-background" : "hidden"}>
        <div role="toolbar" aria-label="Screen controls" className="flex flex-wrap items-center gap-2">
          {/* Opens a phone's or tablet's keyboard. With a mouse there is nothing to open: a real keyboard types already. */}
          <Toggle
            label="Keyboard"
            className="hidden pointer-coarse:inline-flex"
            pressed={typing}
            onChange={(on) => {
              setTyping(on);
              // Focus within the tap itself, or a phone will not raise its keyboard.
              if (on) typed.current?.focus();
              else rfb.current?.focus();
            }}
          />
          {MODIFIERS.map((m) => (
            <Toggle key={m.key} label={m.label} pressed={held.includes(m.key)} onChange={(on) => hold(m.key, on)} />
          ))}
          <Button onClick={() => tap(KEY.escape)}>Esc</Button>
          <Button onClick={() => tap(KEY.tab)}>Tab</Button>
          <Button onClick={() => void paste()}>Send clipboard</Button>
          {copied !== null && <Button onClick={() => void copy(copied)}>Copy from screen</Button>}
          <Button onClick={screenshot}>Screenshot</Button>
          {/* iPhone Safari has no element full screen: no button that would do nothing */}
          {document.fullscreenEnabled && <Button
              onClick={() => {
                void frame.current?.requestFullscreen();
                toRemote();
              }}
            >
              Full screen
            </Button>}
          <Button
            onClick={() => {
              if (!rfb.current) return;
              releaseModifiers(rfb.current);
              rfb.current.disconnect();
            }}
          >
            Disconnect
          </Button>
        </div>
        <p role="status" className="type-body-sm text-muted-foreground empty:hidden">
          {note}
        </p>
        <Textarea
          ref={typed}
          aria-label="Type on the remote screen"
          placeholder="Type here to send it to the screen"
          rows={1}
          // Out of sight until asked for, but always there so that the tap above can focus it.
          className={typing ? "min-h-0 w-full" : "sr-only"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onInput={onTyped}
          onFocus={(event) => {
            event.currentTarget.value = before.current = "";
          }}
          onKeyDown={(event) => {
            // Backspace on an empty field changes nothing, so it never reaches onInput.
            if (event.key === "Backspace" && event.currentTarget.value === "") press([KEY.backspace]);
          }}
        />
        <div ref={target} className="aspect-video w-full overflow-hidden" />
      </div>
    </div>
  );
}

