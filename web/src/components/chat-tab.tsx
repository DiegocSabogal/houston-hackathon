// Chat tab — send messages to the agent and see responses in real time.

import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, Plus, ChevronLeft, Loader2, StopCircle } from "lucide-react";
import type { Agent, ConversationEntry } from "@houston-ai/engine-client";
import { getEngine, getWs, useEngineReady } from "../lib/engine";

interface Props {
  agent: Agent;
}

export function ChatTab({ agent }: Props) {
  const ready = useEngineReady();
  const qc = useQueryClient();
  const [selectedSession, setSelectedSession] = useState<ConversationEntry | null>(null);

  const { data: conversations, isLoading } = useQuery({
    queryKey: ["conversations", agent.folderPath],
    enabled: ready,
    queryFn: () => getEngine().listConversations(agent.folderPath),
    refetchInterval: 4_000,
  });

  const handleNew = (session: ConversationEntry) => {
    setSelectedSession(session);
    qc.invalidateQueries({ queryKey: ["conversations", agent.folderPath] });
  };

  if (selectedSession) {
    return (
      <ChatView
        agent={agent}
        session={selectedSession}
        onBack={() => setSelectedSession(null)}
      />
    );
  }

  return (
    <ConversationList
      agent={agent}
      conversations={conversations ?? []}
      isLoading={isLoading}
      onSelect={setSelectedSession}
      onNew={handleNew}
    />
  );
}

// ---------- Conversation list ----------

function ConversationList({
  agent,
  conversations,
  isLoading,
  onSelect,
  onNew,
}: {
  agent: Agent;
  conversations: ConversationEntry[];
  isLoading: boolean;
  onSelect: (c: ConversationEntry) => void;
  onNew: (c: ConversationEntry) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [title, setTitle] = useState("");
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: async ({ text, name }: { text: string; name: string }) => {
      const activity = await getEngine().createActivity(agent.folderPath, {
        title: name,
        description: text,
      });
      const sessionKey = `activity-${activity.id}`;
      await getEngine().startSession(agent.folderPath, { sessionKey, prompt: text });
      return { activity, sessionKey };
    },
    onSuccess: ({ activity, sessionKey }) => {
      setPrompt("");
      setTitle("");
      setShowForm(false);
      qc.invalidateQueries({ queryKey: ["conversations", agent.folderPath] });
      qc.invalidateQueries({ queryKey: ["activities", agent.folderPath] });
      onNew({
        id: activity.id,
        title: activity.title,
        description: activity.description,
        status: activity.status,
        type: "activity",
        session_key: sessionKey,
        agent_path: agent.folderPath,
        agent_name: agent.name,
      });
    },
  });

  const STATUS_COLOR: Record<string, string> = {
    needs_you: "bg-amber-100 text-amber-700",
    running: "bg-blue-100 text-blue-700",
    queued: "bg-gray-100 text-gray-600",
    done: "bg-green-100 text-green-700",
    error: "bg-red-100 text-red-700",
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0">
        <span className="text-sm font-medium">{conversations.length} conversations</span>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          New chat
        </button>
      </div>

      {/* New chat form */}
      {showForm && (
        <div className="px-4 py-3 border-b border-border bg-muted/20 shrink-0 space-y-2">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setShowForm(false)}
            placeholder="Nombre de la conversación (ej. Email a Jorge)…"
            className="w-full text-sm font-medium rounded border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && prompt.trim()) {
                const name = title.trim() || prompt.trim().slice(0, 50) + (prompt.length > 50 ? "…" : "");
                create.mutate({ text: prompt.trim(), name });
              }
              if (e.key === "Escape") setShowForm(false);
            }}
            placeholder="¿Qué debe hacer el agente? Ej: Envía un correo a john@example.com…"
            rows={3}
            className="w-full text-sm rounded border border-border bg-background px-3 py-2 resize-none outline-none focus:border-primary"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">⌘+Enter para enviar</span>
            <div className="flex gap-2">
              <button
                onClick={() => { setShowForm(false); setTitle(""); setPrompt(""); }}
                className="px-3 py-1.5 text-sm rounded hover:bg-accent text-muted-foreground"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (!prompt.trim()) return;
                  const name = title.trim() || prompt.trim().slice(0, 50) + (prompt.length > 50 ? "…" : "");
                  create.mutate({ text: prompt.trim(), name });
                }}
                disabled={!prompt.trim() || create.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded bg-primary text-primary-foreground disabled:opacity-40"
              >
                {create.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                {create.isPending ? "Iniciando…" : "Enviar"}
              </button>
            </div>
          </div>
          {create.isError && (
            <p className="text-xs text-destructive">
              {create.error instanceof Error ? create.error.message : "Error al iniciar sesión."}
            </p>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        )}
        {!isLoading && conversations.length === 0 && !showForm && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-8">
            <p className="text-sm font-medium">No conversations yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Click "New chat" and type an instruction for the agent.
            </p>
          </div>
        )}
        {conversations.map((c) => {
          const sc = STATUS_COLOR[c.status ?? "done"] ?? "bg-gray-100 text-gray-600";
          return (
            <button
              key={c.session_key}
              onClick={() => onSelect(c)}
              className="w-full flex items-center gap-3 px-4 py-3 border-b border-border hover:bg-accent/30 text-left"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{c.title}</p>
                {c.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{c.description}</p>
                )}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${sc}`}>
                {c.status ?? "done"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Chat view (messages + composer) ----------

function ChatView({
  agent,
  session,
  onBack,
}: {
  agent: Agent;
  session: ConversationEntry;
  onBack: () => void;
}) {
  const ready = useEngineReady();
  const qc = useQueryClient();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");

  const isRunning = session.status === "running";

  const { data: history } = useQuery({
    queryKey: ["history", session.session_key],
    enabled: ready,
    queryFn: () => getEngine().loadChatHistory(agent.folderPath, session.session_key),
    refetchInterval: isRunning ? 2_000 : false,
  });

  // Subscribe to WS for real-time updates
  useEffect(() => {
    if (!ready) return;
    const ws = getWs();
    ws.subscribe(["*"]);
    const unsub = ws.onEvent(() => {
      qc.invalidateQueries({ queryKey: ["history", session.session_key] });
      qc.invalidateQueries({ queryKey: ["conversations", agent.folderPath] });
    });
    return () => {
      ws.unsubscribe(["*"]);
      unsub();
    };
  }, [ready, session.session_key, agent.folderPath, qc]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history?.length]);

  const send = useMutation({
    mutationFn: (prompt: string) =>
      getEngine().startSession(agent.folderPath, {
        sessionKey: session.session_key,
        prompt,
      }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["history", session.session_key] });
    },
  });

  const cancel = useMutation({
    mutationFn: () => getEngine().cancelSession(agent.folderPath, session.session_key),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversations", agent.folderPath] }),
  });

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || send.isPending) return;
    send.mutate(trimmed);
  }, [text, send]);

  const messages = (history ?? []) as Array<{ feed_type: string; data: unknown }>;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
        <button onClick={onBack} className="p-1 rounded hover:bg-accent">
          <ChevronLeft className="size-4 text-muted-foreground" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{session.title}</p>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-blue-600">
              <Loader2 className="size-3 animate-spin" /> Running
            </span>
            <button
              onClick={() => cancel.mutate()}
              className="p-1 rounded hover:bg-accent"
              title="Stop"
            >
              <StopCircle className="size-4 text-muted-foreground" />
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
            {isRunning ? (
              <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Agent is working…</span>
            ) : (
              "No messages yet."
            )}
          </div>
        )}
{dedupeMessages(messages).map((m, i) => (
          <MessageBubble key={i} entry={m} />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-border px-3 py-2 shrink-0">
        {send.isError && (
          <p className="text-xs text-destructive mb-1">
            {send.error instanceof Error ? send.error.message : "Send failed."}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSend();
            }}
            placeholder="Reply to the agent… (⌘+Enter to send)"
            rows={2}
            className="flex-1 text-sm rounded-lg border border-border bg-muted/30 px-3 py-2 resize-none outline-none focus:border-primary"
          />
          <button
            onClick={handleSend}
            disabled={!text.trim() || send.isPending || isRunning}
            className="p-2.5 rounded-lg bg-primary text-primary-foreground disabled:opacity-40 shrink-0"
            title="Send (⌘+Enter)"
          >
            {send.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Message bubble ----------

// Colapsa mensajes duplicados/intermedios:
// - Si hay varios assistant_text seguidos antes de final_result, muestra solo el último
// - Elimina duplicados exactos consecutivos
function dedupeMessages(msgs: Array<{ feed_type: string; data: unknown }>) {
  const ASSISTANT_TYPES = new Set(["assistant_text", "assistant_message", "text", "message"]);

  // Collect all unique assistant texts that appear — keep only last occurrence
  const assistantTexts = new Map<string, number>();
  msgs.forEach((m, i) => {
    if (ASSISTANT_TYPES.has(m.feed_type)) {
      const key = JSON.stringify(m.data);
      assistantTexts.set(key, i); // overwrite → last index wins
    }
  });
  const keepIndices = new Set(assistantTexts.values());

  return msgs.filter((m, i) => {
    if (ASSISTANT_TYPES.has(m.feed_type)) {
      return keepIndices.has(i); // only keep last occurrence of each unique text
    }
    return true; // keep all non-assistant messages
  });
}

function extractText(data: unknown): string {
  if (typeof data === "string") return data;
  if (typeof data === "object" && data !== null) {
    const d = data as Record<string, unknown>;
    if (typeof d.text === "string") return d.text;
    if (typeof d.message === "string") return d.message;
    if (typeof d.content === "string") return d.content;
    if (typeof d.error === "string") return d.error;
    // Final result may have nested output
    if (typeof d.output === "string") return d.output;
    if (typeof d.result === "string") return d.result;
    const s = JSON.stringify(data);
    return s === "{}" ? "" : s;
  }
  return String(data ?? "");
}

function MessageBubble({ entry }: { entry: { feed_type: string; data: unknown } }) {
  const type = entry.feed_type;
  const text = extractText(entry.data);

  // User messages
  if (type === "user_message" || type === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-2xl rounded-br-sm px-3 py-2 text-sm whitespace-pre-wrap bg-primary text-primary-foreground">
          {text}
        </div>
      </div>
    );
  }

  // Assistant text / streamed content
  if (type === "assistant_text" || type === "assistant_message" || type === "text" || type === "message") {
    if (!text) return null;
    return (
      <div className="flex justify-start">
        <div className="max-w-[75%] rounded-2xl rounded-bl-sm px-3 py-2 text-sm whitespace-pre-wrap bg-muted text-foreground">
          {text}
        </div>
      </div>
    );
  }

  // Final result — solo metadata (cost, etc.), nunca mostrar como burbuja
  if (type === "final_result" || type === "result") {
    return null;
  }

  // Provider / tool errors — show inline in red
  if (type === "provider_error" || type === "error") {
    const msg = text || "Provider error";
    return (
      <div className="flex justify-start">
        <div className="max-w-[75%] rounded-lg px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200">
          ⚠ {msg}
        </div>
      </div>
    );
  }

  // Tool use / tool result — show compact
  if (type === "tool_use" || type === "tool_result" || type === "tool_call") {
    const d = entry.data as Record<string, unknown> | null;
    const toolName = (d && (d.name ?? d.tool_name ?? d.tool)) as string | undefined;
    const label = toolName ? `🔧 ${toolName}` : `🔧 ${type.replace(/_/g, " ")}`;
    return (
      <div className="flex justify-center">
        <span className="text-xs text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full italic">
          {label}
        </span>
      </div>
    );
  }

  // Skip empty / noisy system events silently
  const SILENT = ["thinking", "ping", "heartbeat", "session_start", "session_end", "debug"];
  if (SILENT.includes(type) || !text || text === "{}") return null;

  // Fallback — show as small system pill
  return (
    <div className="flex justify-center">
      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
        {type.replace(/_/g, " ")}{text && text !== "{}" ? `: ${text.slice(0, 60)}` : ""}
      </span>
    </div>
  );
}
