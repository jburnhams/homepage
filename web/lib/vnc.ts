// The two things the viewer needs from noVNC that its public API does not give: a login wayvnc accepts, and the
// keysyms for text typed on an on-screen keyboard.
import RFB, { type RFBOptions } from "@novnc/novnc";

/** RFB security type VeNCrypt. */
const VENCRYPT = 19;

/**
 * wayvnc offers VeNCrypt first, but only its TLS subtypes, which a browser cannot speak; noVNC takes the first type it
 * knows in the server's order and so would stop there. Refusing VeNCrypt makes it take the next, Apple's Diffie-Hellman
 * login (type 30), which carries the same user name and password. This reaches into a private method, which is why
 * noVNC is pinned to an exact version: check it, by logging in to a real wayvnc, when upgrading.
 */
export function connectScreen(target: Element, url: string, options: RFBOptions): RFB {
  const rfb = new RFB(target, url, options);
  // The server's list arrives in a later task, so this is in place before it is read.
  const internal = rfb as unknown as { _isSupportedSecurityType: (type: number) => boolean };
  const supported = internal._isSupportedSecurityType.bind(rfb);
  internal._isSupportedSecurityType = (type) => type !== VENCRYPT && supported(type);
  return rfb;
}

export const KEY = {
  backspace: 0xff08,
  tab: 0xff09,
  enter: 0xff0d,
  escape: 0xff1b,
  control: 0xffe3,
  alt: 0xffe9,
  super: 0xffeb,
} as const;

/** X11 keysym for one character: Latin-1 is its own keysym, everything else is Unicode plus 0x01000000. */
export function keysym(char: string): number {
  if (char === "\n") return KEY.enter;
  if (char === "\t") return KEY.tab;
  const code = char.codePointAt(0)!;
  return code < 0x100 ? code : 0x01000000 + code;
}

/**
 * The keys that turn `before` into `after`: backspaces, then characters. Phone keyboards do not send usable key
 * events (autocorrect rewrites whole words), so the text field is compared instead.
 */
export function keysFor(before: string, after: string): number[] {
  const a = Array.from(before);
  const b = Array.from(after);
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same += 1;
  return [...a.slice(same).map(() => KEY.backspace as number), ...b.slice(same).map(keysym)];
}
