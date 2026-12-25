// The viewer's page states and keyboard translation. The connection itself needs a real wayvnc and a canvas, neither of
// which jsdom has, so it is not tested here (see web/AGENTS.md for how to check it).
import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithStrata } from "strata-react/testing";
import { KEY, keysFor, keysym } from "@/lib/vnc";
import { App } from "@/src/app";
import { ScreenPage } from "@/src/screen";
import { screenOn, server } from "./server";

const secure = (value: boolean) => Object.defineProperty(window, "isSecureContext", { configurable: true, value });
afterEach(() => secure(true));

describe("the screen page", () => {
  it("is linked from the status page only when the viewer is set up", async () => {
    server.use(screenOn);
    renderWithStrata(<App />);
    expect(await screen.findByRole("link", { name: "Screen" })).toHaveAttribute("href", "/_home/screen");
  });

  it("asks for the machine's user name and password", async () => {
    secure(true);
    server.use(screenOn);
    renderWithStrata(<ScreenPage />);
    expect(await screen.findByLabelText("User name")).toBeRequired();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Connect" })).toBeEnabled();
  });

  it("says why it cannot log in over plain http", async () => {
    secure(false);
    server.use(screenOn);
    renderWithStrata(<ScreenPage />);
    expect(await screen.findByText(/Open this page over https/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("says how to turn it on when it is off", async () => {
    renderWithStrata(<ScreenPage />);
    expect(await screen.findByText(/homepage set screen/)).toBeInTheDocument();
  });
});

describe("typing on a phone keyboard", () => {
  it("turns a change in the text field into keys", () => {
    expect(keysFor("", "hi")).toEqual([104, 105]);
    expect(keysFor("teh", "the")).toEqual([KEY.backspace, KEY.backspace, 104, 101]);
    expect(keysFor("a\u{1F600}", "a")).toEqual([KEY.backspace]);
  });

  it("maps characters to X11 keysyms", () => {
    expect(keysym("A")).toBe(65);
    expect(keysym("£")).toBe(0xa3);
    expect(keysym("€")).toBe(0x010020ac);
    expect(keysym("\n")).toBe(KEY.enter);
  });
});
