// The files page is strata-react's FileBrowser (tested there); this is only the page around it.
import { screen } from "@testing-library/react";
import { renderWithStrata } from "strata-react/testing";
import { describe, expect, it } from "vitest";
import { App } from "@/src/app";
import { FilesPage } from "@/src/files";
import { fileListing, filesOn, server } from "./server";

describe("the files page", () => {
  it("is linked from the status page only when a folder is shared", async () => {
    server.use(filesOn);
    renderWithStrata(<App />);
    expect(await screen.findByRole("link", { name: "Stuff" })).toHaveAttribute("href", "/_home/files");
  });

  it("shows the folder under its name", async () => {
    server.use(filesOn, fileListing);
    renderWithStrata(<FilesPage />);
    expect(await screen.findByRole("heading", { name: "Stuff" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Download notes.txt" })).toBeInTheDocument();
  });

  it("says how to turn it on when it is off", async () => {
    renderWithStrata(<FilesPage />);
    expect(await screen.findByText(/homepage set files/)).toBeInTheDocument();
  });
});
