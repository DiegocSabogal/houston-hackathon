// Agent panel — tabs: Instructions, Activity, Integrations, Chat (stub).

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, RefreshCw } from "lucide-react";
import type { Agent } from "@houston-ai/engine-client";
import { getEngine, useEngineReady } from "../lib/engine";
import { IntegrationsTab } from "./integrations-tab";
import { ChatTab } from "./chat-tab";
import { SettingsTab } from "./settings-tab";
import { SkillsTab } from "./skills-tab";

type Tab = "instructions" | "skills" | "activity" | "integrations" | "chat" | "settings";

interface Props {
  agent: Agent;
}

export function AgentPanel({ agent }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("instructions");

  return (
    <div className="flex flex-1 flex-col min-w-0 h-full">
      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-border px-4 h-11 shrink-0">
        <span className="font-semibold text-sm mr-3 truncate">{agent.name}</span>
        {(["instructions", "skills", "activity", "integrations", "chat", "settings"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-3 py-1.5 text-sm rounded-md capitalize transition-colors ${
              activeTab === t
                ? "bg-accent font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "instructions" && <InstructionsTab agent={agent} />}
        {activeTab === "skills" && <SkillsTab agent={agent} />}
        {activeTab === "activity" && <ActivityTab agent={agent} />}
        {activeTab === "integrations" && <IntegrationsTab />}
        {activeTab === "chat" && <ChatTab agent={agent} />}
        {activeTab === "settings" && <SettingsTab />}
      </div>
    </div>
  );
}

// ---------- Instructions tab ----------

function InstructionsTab({ agent }: { agent: Agent }) {
  const qc = useQueryClient();
  const ready = useEngineReady();

  const { data: content, isLoading } = useQuery({
    queryKey: ["claudemd", agent.folderPath],
    enabled: ready,
    queryFn: async () => {
      try {
        return await getEngine().readAgentFile(agent.folderPath, "CLAUDE.md");
      } catch {
        return "";
      }
    },
  });

  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? content ?? "";

  const save = useMutation({
    mutationFn: (val: string) =>
      getEngine().writeAgentFile(agent.folderPath, "CLAUDE.md", val),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["claudemd", agent.folderPath] });
      setDraft(null);
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Agent Instructions</h2>
          <p className="text-xs text-muted-foreground">
            Role, goals, and behavior for this agent (CLAUDE.md)
          </p>
        </div>
        <button
          disabled={draft === null || save.isPending}
          onClick={() => save.mutate(text)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground disabled:opacity-40 hover:opacity-90"
        >
          <Save className="size-3.5" />
          {save.isPending ? "Saving…" : "Save"}
        </button>
      </div>

      <textarea
        value={text}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={`# ${agent.name}\n\nDescribe this agent's role, goals, and instructions here.\n\nExample:\nYou are a helpful assistant specialized in...\n\n## Goals\n- ...\n\n## Rules\n- ...`}
        className="flex-1 w-full rounded-lg border border-border bg-muted/20 p-3 text-sm font-mono resize-none outline-none focus:border-primary focus:ring-1 focus:ring-primary"
      />

      {save.isError && (
        <p className="text-xs text-destructive">Failed to save. Try again.</p>
      )}
    </div>
  );
}

// ---------- Activity tab ----------

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  needs_you: { label: "Needs You", color: "bg-amber-100 text-amber-800" },
  running:   { label: "Running",   color: "bg-blue-100 text-blue-800" },
  queued:    { label: "Queued",    color: "bg-gray-100 text-gray-600" },
  done:      { label: "Done",      color: "bg-green-100 text-green-800" },
  error:     { label: "Error",     color: "bg-red-100 text-red-800" },
};

function ActivityTab({ agent }: { agent: Agent }) {
  const qc = useQueryClient();
  const ready = useEngineReady();

  const { data: activities, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["activities", agent.folderPath],
    enabled: ready,
    queryFn: () => getEngine().listActivities(agent.folderPath),
    refetchInterval: 5_000,
  });

  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPrompt, setNewPrompt] = useState("");

  const createActivity = useMutation({
    mutationFn: async ({ title, prompt }: { title: string; prompt: string }) => {
      const activity = await getEngine().createActivity(agent.folderPath, { title, description: prompt });
      if (prompt.trim()) {
        const sessionKey = `activity-${activity.id}`;
        await getEngine().startSession(agent.folderPath, { sessionKey, prompt: prompt.trim() });
      }
      return activity;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["activities", agent.folderPath] });
      setNewTitle("");
      setNewPrompt("");
      setShowNew(false);
    },
  });

  const deleteActivity = useMutation({
    mutationFn: (id: string) => getEngine().deleteActivity(agent.folderPath, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["activities", agent.folderPath] }),
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0">
        <span className="text-sm text-muted-foreground">
          {activities?.length ?? 0} missions
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="rounded p-1 hover:bg-accent"
            title="Refresh"
          >
            <RefreshCw className={`size-3.5 text-muted-foreground ${isFetching ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            New mission
          </button>
        </div>
      </div>

      {/* New mission form */}
      {showNew && (
        <form
          className="flex flex-col gap-2 px-4 py-3 border-b border-border bg-muted/20 shrink-0"
          onSubmit={(e) => {
            e.preventDefault();
            if (newTitle.trim()) createActivity.mutate({ title: newTitle.trim(), prompt: newPrompt.trim() });
          }}
        >
          <input
            autoFocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setShowNew(false)}
            placeholder="Mission title…"
            className="text-sm rounded border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
          />
          <textarea
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            placeholder="Instructions for the agent (optional)…&#10;e.g. Send an email to john@example.com confirming our meeting tomorrow"
            rows={3}
            className="text-sm rounded border border-border bg-background px-3 py-2 resize-none outline-none focus:border-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-3 py-1.5 rounded text-sm hover:bg-accent text-muted-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim() || createActivity.isPending}
              className="px-3 py-1.5 rounded text-sm bg-primary text-primary-foreground disabled:opacity-40"
            >
              {createActivity.isPending ? "Starting…" : "Create & run"}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            Loading…
          </div>
        )}
        {!isLoading && activities?.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-medium">No missions yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Click "New mission" to create the first one.
            </p>
          </div>
        )}
        {(activities ?? []).map((a) => {
          const s = STATUS_LABELS[a.status] ?? { label: a.status, color: "bg-gray-100 text-gray-600" };
          return (
            <div
              key={a.id}
              className="flex items-center gap-3 px-4 py-3 border-b border-border hover:bg-accent/30 group"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{a.title}</p>
                {a.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{a.description}</p>
                )}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${s.color}`}>
                {s.label}
              </span>
              <button
                onClick={() => deleteActivity.mutate(a.id)}
                className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive transition-opacity"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
