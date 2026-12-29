import * as React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { StrataQueryProvider, ThemeProvider, startClientLog } from "strata-react";
import { App } from "./app";

// Its own chunk: only the screen page needs noVNC.
const ScreenPage = React.lazy(() => import("./screen").then((m) => ({ default: m.ScreenPage })));

const FilesPage = React.lazy(() => import("./files").then((m) => ({ default: m.FilesPage })));

// ThemeProvider owns the `.dark` class (system until a person chooses). The router is there for
// DataTable, which keeps its sort in the URL; the page is served at /, so no base path.
// Browser errors and slow or failed requests go to the site's one collector.
startClientLog({ app: 'homepage' })

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <StrataQueryProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/_home/screen" element={<React.Suspense fallback={null}><ScreenPage /></React.Suspense>} />
          <Route path="/_home/files" element={<React.Suspense fallback={null}><FilesPage /></React.Suspense>} />
          <Route path="*" element={<App />} />
        </Routes>
      </BrowserRouter>
    </StrataQueryProvider>
  </ThemeProvider>,
);
