import * as React from "react";
import { DataView, PageHeader, Skeleton, TextLink, usePoll } from "strata-react";
import { RemoteScreen } from "@/components/remote-screen";
import { useStatus } from "./use-status";

/** `/_home/screen`: the desktop, when the `screen` setting says where its WebSocket is. */
export function ScreenPage() {
  const state = useStatus(usePoll({ every: 60_000 }));
  React.useEffect(() => {
    if (state.status === "ready") document.title = `${state.data.hostname}: screen`;
  }, [state]);
  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
      <PageHeader title="Screen" actions={<TextLink href="/">Back to status</TextLink>} />
      <DataView state={state} isEmpty={() => false} skeleton={<Skeleton className="h-48 w-full max-w-sm" />} empty={null}>
        {(data) =>
          data.screen ? (
            <RemoteScreen path={data.screen} />
          ) : (
            <p className="type-body">The screen viewer is off. Turn it on with: homepage set screen /_vnc</p>
          )
        }
      </DataView>
    </main>
  );
}
