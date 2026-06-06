// Desktop shell — two-column layout using @houston-ai/layout.
// Left: sidebar with workspace name + agent list.
// Right: AgentView (tabs + content) or welcome screen.

import { useState } from "react";
import { AppSidebar, WorkspaceSwitcher } from "@houston-ai/layout";
import { HoustonAvatar, resolveAgentColor } from "@houston-ai/core";
import type { Agent } from "@houston-ai/engine-client";
import { useCurrentWorkspace } from "../hooks/use-conversations";
import { useAgents } from "../hooks/use-agents";
import { AgentView } from "./agent-view";

export function DesktopShell() {
  const ws = useCurrentWorkspace();
  const { data: agents } = useAgents(ws?.id ?? null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  const selectedAgent =
    agents?.find((a) => a.id === selectedAgentId) ?? agents?.[0] ?? null;

  // Sync default selection when agents load.
  if (!selectedAgentId && agents && agents.length > 0 && !selectedAgent) {
    setSelectedAgentId(agents[0].id);
  }

  const sidebarItems = (agents ?? []).map((a: Agent) => ({
    id: a.id,
    name: a.name,
    icon: (
      <HoustonAvatar
        color={resolveAgentColor(a.color)}
        diameter={24}
        running={false}
      />
    ),
  }));

  return (
    <AppSidebar
      header={
        <WorkspaceSwitcher
          workspaces={ws ? [{ id: ws.id, name: ws.name }] : []}
          currentId={ws?.id ?? ""}
          currentName={ws?.name ?? "Loading…"}
          onSwitch={() => {}}
          onCreate={() => {}}
        />
      }
      sectionLabel="Agents"
      items={sidebarItems}
      selectedId={selectedAgent?.id ?? null}
      onSelect={(id: string) => setSelectedAgentId(id)}
      labels={{
        addItem: "Add agent",
        moreOptions: "More options",
        renameItem: "Rename",
        deleteItem: "Delete",
      }}
    >
      <div className="flex flex-1 flex-col min-w-0 h-full">
        {selectedAgent ? (
          <AgentView agent={selectedAgent} />
        ) : (
          <WelcomeScreen hasAgents={(agents?.length ?? 0) > 0} />
        )}
      </div>
    </AppSidebar>
  );
}

function WelcomeScreen({ hasAgents }: { hasAgents: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center px-8">
      {hasAgents ? (
        <p className="text-sm text-muted-foreground">Select an agent to get started.</p>
      ) : (
        <>
          <p className="text-base font-medium">No agents yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an agent on your Houston engine to get started.
          </p>
        </>
      )}
    </div>
  );
}
