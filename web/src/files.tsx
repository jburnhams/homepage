import { DataView, FileBrowser, PageHeader, Skeleton, TextLink, usePoll } from "strata-react";
import { hlsAttacher } from "strata-react/hls";
import * as React from "react";
import { useStatus } from "./use-status";

// A converted video is asked for no larger than the player shows it: every extra pixel is made by the server as it plays,
// and a fast link would otherwise have it making 4K for a small window. Full screen or a bigger window asks for more.
const attach = hlsAttacher({ config: { capLevelToPlayerSize: true } });

/** `/_home/files`: the shared folder, when the `files` setting names one. */
export function FilesPage() {
  const state = useStatus(usePoll({ every: 60_000 }));
  React.useEffect(() => {
    if (state.status === "ready") document.title = `${state.data.hostname}: ${state.data.files || "files"}`;
  }, [state]);
  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
      <DataView state={state} isEmpty={() => false} skeleton={<Skeleton className="h-48 w-full" />} empty={null}>
        {(data) => (
          <>
            <PageHeader title={data.files || "Files"} actions={<TextLink href="/">Back to status</TextLink>} />
            {data.files ? (
              <FileBrowser api="/_home/api/files" attach={attach} rootLabel={data.files} />
            ) : (
              <p className="type-body">No folder is shared. Choose one with: homepage set files "Name | /path"</p>
            )}
          </>
        )}
      </DataView>
    </main>
  );
}
