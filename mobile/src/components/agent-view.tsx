// AgentView — TabBar + content for a selected agent.
// Tabs: Activity (kanban), Chat, Routines.

import { useState } from "react";
import { TabBar } from "@houston-ai/layout";
import { KanbanBoard } from "@houston-ai/board";
import type { KanbanItem, KanbanColumnConfig } from "@houston-ai/board";
import type { Agent, ConversationEntry } from "@houston-ai/engine-client";
import { useAllConversations } from "../hooks/use-conversations";
import { DesktopChatView } from "./desktop-chat-view";
import { Plus } from "lucide-react";
import { Button } from "@houston-ai/core";

type TabId = "activity" | "chat";

const TABS = [
  { id: "activity", label: "Activity" },
  { id: "chat", label: "Chat" },
];

const STATUS_TO_COLUMN: Record<string, string> = {
  needs_you: "needs_you",
  running: "running",
  queued: "queued",
  done: "done",
};

const KANBAN_COLUMNS: KanbanColumnConfig[] = [
  { id: "needs_you", label: "Needs You", statuses: ["needs_you"] },
  { id: "running", label: "Running", statuses: ["running"] },
  { id: "queued", label: "Queued", statuses: ["queued"] },
  { id: "done", label: "Done", statuses: ["done"] },
];

export function AgentView({ agent }: { agent: Agent }) {
  const [activeTab, setActiveTab] = useState<TabId>("activity");
  const [selectedSessionKey, setSelectedSessionKey] = useState<string | null>(null);

  const { data: conversations } = useAllConversations();
  const agentConvos = (conversations ?? []).filter(
    (c) => c.agent_path === agent.folderPath,
  );

  const handleSelectConvo = (convo: ConversationEntry) => {
    setSelectedSessionKey(convo.session_key);
    setActiveTab("chat");
  };

  const handleNewMission = () => {
    setSelectedSessionKey(`draft-${Date.now()}`);
    setActiveTab("chat");
  };

  const handleKanbanSelect = (item: KanbanItem) => {
    const convo = agentConvos.find((c) => c.session_key === item.id);
    if (convo) handleSelectConvo(convo);
  };

  const kanbanItems = agentConvos.map((c) => ({
    id: c.session_key,
    title: c.title,
    status: STATUS_TO_COLUMN[c.status ?? "done"] ?? "done",
    updatedAt: c.updated_at ?? "",
  }));

  return (
    <div className="flex flex-1 flex-col min-w-0 h-full">
      <TabBar
        title={agent.name}
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as TabId)}
        actions={
          <Button size="sm" className="gap-1.5" onClick={handleNewMission}>
            <Plus className="size-3.5" />
            New mission
          </Button>
        }
      />

      <div className="flex flex-1 min-h-0">
        {activeTab === "activity" && (
          <div className="flex-1 overflow-auto p-4">
            <KanbanBoard
              columns={KANBAN_COLUMNS}
              items={kanbanItems}
              selectedId={selectedSessionKey ?? undefined}
              onSelect={handleKanbanSelect}
              runningStatuses={["running"]}
              approveStatuses={["needs_you"]}
              errorStatuses={[]}
              cardLabels={{
                approveTooltip: "Reply",
                deleteTooltip: "Delete",
                renameTooltip: "Rename",
              }}
            />
          </div>
        )}

        {activeTab === "chat" && (
          <DesktopChatView
            agent={agent}
            sessionKey={selectedSessionKey}
            onSessionChange={setSelectedSessionKey}
          />
        )}
      </div>
    </div>
  );
}
