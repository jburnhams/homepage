// The machine's desktop in the browser: noVNC to wayvnc over a WebSocket the proxy forwards. The page asks for the
// same user name and password a VNC client does, keeps neither, and wayvnc checks them.
import * as React from "react";
import type RFB from "@novnc/novnc";
import { Button, Field, Input, Textarea, Toggle } from "strata-react";
import { connectScreen, KEY, keysFor } from "@/lib/vnc";

type Phase = { name: "form"; error?: string } | { name: "connecting" | "connected" };
type Credentials = { username: string; password: string };

const MODIFIERS = [
  { key: "super", label: "Super" },
  { key: "control", label: "Ctrl" },
  { key: "alt", label: "Alt" },
] as const;
type Modifier = (typeof MODIFIERS)[number]["key"];

export function RemoteScreen({ path }: { path: string }) {
  const [phase, setPhase] = React.useState<Phase>({ name: "form" });
  const [credentials, setCredentials] = React.useState<Credentials | null>(null);
  const [held, setHeld] = React.useState<Modifier[]>([]);
  const [typing, setTyping] = React.useState(false);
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
    client.addEventListener("connect", onConnect);
    client.addEventListener("securityfailure", onRefused);
    client.addEventListener("disconnect", onDisconnect);
    return () => {
      client.removeEventListener("disconnect", onDisconnect);
      rfb.current = null;
      if (!closed) client.disconnect(); // noVNC logs an error for closing twice
    };
  }, [credentials, path]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPhase({ name: "connecting" });
    setCredentials({ username: String(form.get("username")), password: String(form.get("password")) });
  };

  /** Press and release one key, with whatever modifiers are held down, which are then let go. */
  const press = (keys: number[]) => {
    const client = rfb.current;
    if (!client || keys.length === 0) return;
    for (const m of held) client.sendKey(KEY[m], null, true);
    for (const k of keys) client.sendKey(k, null);
    for (const m of held) client.sendKey(KEY[m], null, false);
    if (held.length) setHeld([]);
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
          <Toggle
            label="Keyboard"
            pressed={typing}
            onChange={(on) => {
              setTyping(on);
              // Focus within the tap itself, or a phone will not raise its keyboard.
              if (on) typed.current?.focus();
              else rfb.current?.focus();
            }}
          />
          {MODIFIERS.map((m) => (
            <Toggle key={m.key} label={m.label} pressed={held.includes(m.key)} onChange={(on) => setHeld((h) => (on ? [...h, m.key] : h.filter((x) => x !== m.key)))} />
          ))}
          <Button onClick={() => press([KEY.escape])}>Esc</Button>
          <Button onClick={() => press([KEY.tab])}>Tab</Button>
          {/* iPhone Safari has no element full screen: no button that would do nothing */}
          {document.fullscreenEnabled && <Button onClick={() => void frame.current?.requestFullscreen()}>Full screen</Button>}
          <Button onClick={() => rfb.current?.disconnect()}>Disconnect</Button>
        </div>
        <Textarea
          ref={typed}
          aria-label="Type on the remote screen"
          placeholder="Type here to send it to the screen"
          rows={1}
          // Out of sight until asked for, but always there so that the tap above can focus it.
          className={typing ? "w-full" : "sr-only"}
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

