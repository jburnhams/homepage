// noVNC ships no types; this declares only what `components/remote-screen.tsx` and `lib/vnc.ts` use.
declare module "@novnc/novnc" {
  export interface RFBOptions {
    credentials?: { username?: string; password?: string };
    shared?: boolean;
  }
  export default class RFB extends EventTarget {
    constructor(target: Element, url: string, options?: RFBOptions);
    scaleViewport: boolean;
    background: string;
    focus(): void;
    disconnect(): void;
    sendKey(keysym: number, code: string | null, down?: boolean): void;
  }
}
