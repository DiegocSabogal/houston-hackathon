import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { getEngine, useEngineReady } from "../lib/engine";
import { AgentPanel } from "./agent-panel";

export function Shell() {
  const ready = useEngineReady();
  const qc = useQueryClient();

  const { data: workspaces, isLoading: wsLoading } = useQuery({
    queryKey: ["workspaces"],
    enabled: ready,
    queryFn: () => getEngine().listWorkspaces(),
  });

  const ws = workspaces?.[0] ?? null;

  const { data: agents, isLoading: agentsLoading } = useQuery({
    queryKey: ["agents", ws?.id],
    enabled: ready && !!ws?.id,
    queryFn: () => getEngine().listAgents(ws!.id),
  });

  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const selectedAgent = agents?.find((a) => a.id === selectedAgentId) ?? agents?.[0] ?? null;

  // Create workspace
  const [wsName, setWsName] = useState("");
  const createWs = useMutation({
    mutationFn: (name: string) => getEngine().createWorkspace({ name }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["workspaces"] }); setWsName(""); },
  });

  // Create agent
  const [agentName, setAgentName] = useState("");
  const [showNewAgent, setShowNewAgent] = useState(false);
  const createAgent = useMutation({
    mutationFn: (name: string) =>
      getEngine().createAgent(ws!.id, { name, configId: "default" }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["agents", ws?.id] });
      setAgentName("");
      setShowNewAgent(false);
      setSelectedAgentId(result.agent.id);
    },
  });

  return (
    <div className="flex h-full bg-background text-foreground">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r border-border flex flex-col">
        {/* Workspace header */}
        <div className="px-4 py-3 border-b border-border">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Workspace</p>
          {wsLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : ws ? (
            <p className="text-sm font-semibold truncate">{ws.name}</p>
          ) : (
            <form
              className="mt-1 flex gap-1"
              onSubmit={(e) => { e.preventDefault(); if (wsName.trim()) createWs.mutate(wsName.trim()); }}
            >
              <input
                autoFocus
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Workspace name"
                className="flex-1 text-xs rounded border border-border bg-muted/40 px-2 py-1 outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!wsName.trim() || createWs.isPending}
                className="text-xs px-2 py-1 rounded bg-primary text-primary-foreground disabled:opacity-40"
              >
                {createWs.isPending ? "…" : "Create"}
              </button>
            </form>
          )}
        </div>

        {/* Agent list */}
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <div className="flex items-center justify-between px-1 mb-1">
            <p className="text-xs text-muted-foreground font-medium">Agents</p>
            {ws && (
              <button
                onClick={() => setShowNewAgent(true)}
                className="rounded p-0.5 hover:bg-accent"
                title="New agent"
              >
                <Plus className="size-3.5 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* New agent inline form */}
          {showNewAgent && (
            <form
              className="mb-2 flex gap-1"
              onSubmit={(e) => { e.preventDefault(); if (agentName.trim()) createAgent.mutate(agentName.trim()); }}
            >
              <input
                autoFocus
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setShowNewAgent(false)}
                placeholder="Agent name"
                className="flex-1 text-xs rounded border border-border bg-muted/40 px-2 py-1 outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!agentName.trim() || createAgent.isPending}
                className="text-xs px-2 py-1 rounded bg-primary text-primary-foreground disabled:opacity-40"
              >
                {createAgent.isPending ? "…" : "Add"}
              </button>
            </form>
          )}

          <ul className="space-y-0.5">
            {agentsLoading && <li className="px-2 py-1.5 text-sm text-muted-foreground">Loading…</li>}
            {!agentsLoading && agents?.length === 0 && !showNewAgent && (
              <li className="px-2 py-1.5 text-xs text-muted-foreground">
                No agents yet.{" "}
                {ws && (
                  <button className="underline" onClick={() => setShowNewAgent(true)}>
                    Create one
                  </button>
                )}
              </li>
            )}
            {(agents ?? []).map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => setSelectedAgentId(a.id)}
                  className={`w-full text-left px-2 py-1.5 rounded-md text-sm transition-colors ${
                    selectedAgent?.id === a.id ? "bg-accent font-medium" : "hover:bg-accent/50"
                  }`}
                >
                  {a.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {selectedAgent ? (
          <AgentPanel agent={selectedAgent} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
            {ws ? "Select or create an agent" : "Create a workspace to get started"}
          </div>
        )}
      </main>
    </div>
  );
}
