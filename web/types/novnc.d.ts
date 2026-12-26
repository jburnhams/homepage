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
    /** Makes `text` the machine's clipboard. */
    clipboardPasteFrom(text: string): void;
    /** The machine's screen as last drawn, at its own size. */
    toBlob(callback: (blob: Blob | null) => void, type?: string): void;
    sendKey(keysym: number, code: string | null, down?: boolean): void;
  }
}
