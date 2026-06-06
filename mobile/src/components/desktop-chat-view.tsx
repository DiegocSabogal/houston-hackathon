// Desktop chat view — full-height chat panel for an agent session.
// Used inside AgentView's "Chat" tab.

import { useCallback, useState } from "react";
import {
  ChatPanel,
  UserAttachmentMessage,
  decodeSkillMessage,
  decodeAttachmentMessage,
  type FeedItem,
} from "@houston-ai/chat";
import type { Agent } from "@houston-ai/engine-client";
import { useAllConversations } from "../hooks/use-conversations";
import {
  useChatHistory,
  useCreateMission,
  useSendMessage,
} from "../hooks/use-chat";
import { UserSkillMessage } from "./user-skill-message";

interface Props {
  agent: Agent;
  sessionKey: string | null;
  onSessionChange: (key: string) => void;
}

export function DesktopChatView({ agent, sessionKey, onSessionChange }: Props) {
  const { data: conversations } = useAllConversations();
  const convo = conversations?.find((c) => c.session_key === sessionKey);
  const isRunning = convo?.status === "running";

  const isDraft = !sessionKey || sessionKey.startsWith("draft-");
  const querySessionKey = isDraft ? null : sessionKey;

  const sendMutation = useSendMessage(
    agent.folderPath,
    querySessionKey ?? "",
  );
  const createMission = useCreateMission(agent.folderPath);
  const { data: history } = useChatHistory(agent.folderPath, querySessionKey, {
    isActive: isRunning,
  });

  const [sendError, setSendError] = useState<string | null>(null);

  const handleSend = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setSendError(null);

      if (!isDraft && querySessionKey) {
        sendMutation.mutate(trimmed, {
          onError: (e) => setSendError(e instanceof Error ? e.message : "Send failed."),
        });
        return;
      }

      if (createMission.isPending) return;
      try {
        const { sessionKey: newKey } = await createMission.mutateAsync(trimmed);
        onSessionChange(newKey);
      } catch (e) {
        setSendError(e instanceof Error ? e.message : "Could not start mission.");
      }
    },
    [isDraft, querySessionKey, sendMutation, createMission, onSessionChange],
  );

  const feedItems = (history ?? []) as unknown as FeedItem[];

  return (
    <div className="flex flex-1 flex-col min-h-0 h-full">
      {!sessionKey && (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Select a mission or start a new one.
        </div>
      )}

      {sessionKey && (
        <ChatPanel
          sessionKey={sessionKey}
          feedItems={feedItems}
          onSend={handleSend}
          isLoading={sendMutation.isPending || createMission.isPending}
          placeholder="Message the agent…"
          composerHeader={
            sendError ? (
              <div className="mx-3 mb-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {sendError}
              </div>
            ) : undefined
          }
          renderUserMessage={(msg) => {
            const invocation = decodeSkillMessage(msg.content);
            if (invocation) return <UserSkillMessage invocation={invocation} />;
            const att = decodeAttachmentMessage(msg.content);
            if (!att) return undefined;
            return <UserAttachmentMessage invocation={att} />;
          }}
        />
      )}
    </div>
  );
}
