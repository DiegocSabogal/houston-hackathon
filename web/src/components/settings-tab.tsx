// Settings tab — AI provider auth.
//
// Claude (anthropic): API key via VPS env var (browser OAuth doesn't work headless)
// OpenAI (openai):   Device auth flow — user opens URL + enters code in browser
// Gemini (gemini):   API key input

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Loader2, RefreshCw, ExternalLink, Copy, Check } from "lucide-react";
import { getEngine, getWs, useEngineReady } from "../lib/engine";

export function SettingsTab() {
  const ready = useEngineReady();
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-6 py-4 border-b border-border shrink-0">
        <h2 className="text-sm font-semibold">AI Providers</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Connect an AI provider so the agent can process instructions.
        </p>
      </div>
      <div className="p-6 space-y-4">
        <OpenAICard enabled={ready} />
        <ClaudeCard enabled={ready} />
        <GeminiCard enabled={ready} />
      </div>
    </div>
  );
}

// ─── Shared status hook ───────────────────────────────────────────────────────

function useProviderStatus(id: string, enabled: boolean, pollFast = false) {
  return useQuery({
    queryKey: ["provider-status", id],
    enabled,
    queryFn: () => getEngine().providerStatus(id),
    refetchInterval: pollFast ? 3_000 : 20_000,
  });
}

// ─── Shared card wrapper ──────────────────────────────────────────────────────

function ProviderShell({
  label, sub, color, isAuth, isLoading, onRefresh, children,
}: {
  label: string; sub: string; color: string;
  isAuth: boolean; isLoading: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border p-4 transition-colors ${isAuth ? "border-green-300 bg-green-50/40" : "border-border"}`}>
      <div className="flex items-center justify-between mb-1">
        <div>
          <p className={`text-sm font-semibold ${color}`}>{label}</p>
          <p className="text-xs text-muted-foreground">{sub}</p>
        </div>
        <div className="flex items-center gap-2">
          {isLoading ? (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          ) : isAuth ? (
            <CheckCircle2 className="size-5 text-green-500" />
          ) : (
            <XCircle className="size-5 text-muted-foreground/50" />
          )}
          <button onClick={onRefresh} className="p-1 rounded hover:bg-accent" title="Refresh status">
            <RefreshCw className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

// ─── OpenAI card ─────────────────────────────────────────────────────────────

type DeviceStep = "idle" | "waiting_url" | "waiting_user" | "done";

function OpenAICard({ enabled }: { enabled: boolean }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<DeviceStep>("idle");
  const [loginUrl, setLoginUrl] = useState("");
  const [userCode, setUserCode] = useState("");
  const [copied, setCopied] = useState(false);

  const { data: status, isLoading, refetch } = useProviderStatus(
    "codex", enabled, step === "waiting_url" || step === "waiting_user"
  );
  const isAuth = status?.authState === "authenticated";
  const isInstalled = status?.cliInstalled ?? false;

  // WS listener — subscribe to providers topic
  useEffect(() => {
    if (!enabled) return;
    const ws = getWs();
    ws.subscribe(["providers", "*"]);
    return ws.onEvent((payload: unknown) => {
      const ev = payload as {
        type?: string;
        data?: { provider?: string; url?: string; user_code?: string | null; success?: boolean; error?: string };
      };
      if (ev.type === "ProviderLoginUrl" && ev.data?.provider === "openai") {
        setLoginUrl(ev.data.url ?? "");
        setUserCode(ev.data.user_code ?? "");
        setStep("waiting_user");
      }
      if (ev.type === "ProviderLoginComplete" && ev.data?.provider === "openai") {
        if (ev.data.success) {
          setStep("done");
          qc.invalidateQueries({ queryKey: ["provider-status", "codex"] });
        } else {
          setStep("idle");
        }
      }
    });
  }, [enabled, qc]);

  const startLogin = useMutation({
    mutationFn: async () => {
      try { await getEngine().cancelProviderLogin("codex"); } catch { /* ok */ }
      setLoginUrl(""); setUserCode(""); setStep("waiting_url");
      await getEngine().providerLogin("codex", { deviceAuth: true });
    },
    onError: () => setStep("idle"),
  });

  const logout = useMutation({
    mutationFn: () => getEngine().providerLogout("codex"),
    onSuccess: () => { setStep("idle"); qc.invalidateQueries({ queryKey: ["provider-status", "codex"] }); },
  });

  const copyCode = () => {
    navigator.clipboard.writeText(userCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ProviderShell label="OpenAI" sub="GPT-4 · Codex" color="text-green-600"
      isAuth={isAuth} isLoading={isLoading} onRefresh={() => refetch()}>

      <p className="text-xs text-muted-foreground mb-3">
        {isAuth ? `Connected · ${status?.cliName}` : "Not connected"}
      </p>

      {!isAuth && isInstalled && (
        <>
          {/* Step 1 — idle */}
          {step === "idle" && (
            <button
              onClick={() => startLogin.mutate()}
              disabled={startLogin.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground disabled:opacity-50 hover:opacity-90"
            >
              {startLogin.isPending
                ? <><Loader2 className="size-3.5 animate-spin" /> Starting…</>
                : "Connect OpenAI"}
            </button>
          )}

          {/* Step 2 — waiting for URL from WS */}
          {step === "waiting_url" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Launching device auth…
              <button onClick={() => setStep("idle")} className="text-xs underline ml-auto">Cancel</button>
            </div>
          )}

          {/* Step 3 — show URL + code to user */}
          {step === "waiting_user" && loginUrl && (
            <div className="space-y-3">
              {/* Code highlight */}
              <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3 text-center">
                <p className="text-xs text-muted-foreground mb-1">Enter this code on the page:</p>
                <div className="flex items-center justify-center gap-2">
                  <code className="text-2xl font-bold tracking-[0.3em] text-foreground">
                    {userCode || "—"}
                  </code>
                  {userCode && (
                    <button onClick={copyCode} className="p-1 rounded hover:bg-accent" title="Copy code">
                      {copied ? <Check className="size-4 text-green-500" /> : <Copy className="size-4 text-muted-foreground" />}
                    </button>
                  )}
                </div>
              </div>

              {/* Open URL button */}
              <a
                href={loginUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700"
              >
                <ExternalLink className="size-4" />
                Open OpenAI authorization page
              </a>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Waiting for you to authorize…
                <button onClick={() => refetch()} className="underline ml-auto">Check now</button>
              </div>

              <button onClick={() => setStep("idle")} className="text-xs text-muted-foreground underline w-full text-center">
                Cancel
              </button>
            </div>
          )}
        </>
      )}

      {isAuth && (
        <button onClick={() => logout.mutate()} disabled={logout.isPending}
          className="text-xs text-muted-foreground underline hover:text-destructive">
          {logout.isPending ? "Disconnecting…" : "Disconnect"}
        </button>
      )}
    </ProviderShell>
  );
}

// ─── Claude card ──────────────────────────────────────────────────────────────

function ClaudeCard({ enabled }: { enabled: boolean }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<DeviceStep>("idle");
  const [loginUrl, setLoginUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [authCode, setAuthCode] = useState("");
  const [codeStep, setCodeStep] = useState<"open" | "paste">("open");

  const { data: status, isLoading, refetch } = useProviderStatus(
    "anthropic", enabled, step === "waiting_url" || step === "waiting_user"
  );
  const isAuth = status?.authState === "authenticated";
  const isInstalled = status?.cliInstalled ?? false;

  // WS listener for ProviderLoginUrl / ProviderLoginComplete
  useEffect(() => {
    if (!enabled) return;
    const ws = getWs();
    ws.subscribe(["providers", "*"]);
    return ws.onEvent((payload: unknown) => {
      const ev = payload as {
        type?: string;
        data?: { provider?: string; url?: string; user_code?: string | null; success?: boolean; error?: string };
      };
      if (ev.type === "ProviderLoginUrl" && ev.data?.provider === "anthropic") {
        setLoginUrl(ev.data.url ?? "");
        setCodeStep("open");
        setStep("waiting_user");
      }
      if (ev.type === "ProviderLoginComplete" && ev.data?.provider === "anthropic") {
        if (ev.data.success) {
          setStep("done");
          qc.invalidateQueries({ queryKey: ["provider-status", "anthropic"] });
        } else {
          setStep("idle");
        }
      }
    });
  }, [enabled, qc]);

  const startLogin = useMutation({
    mutationFn: async () => {
      try { await getEngine().cancelProviderLogin("claude"); } catch { /* ok */ }
      setLoginUrl("");
      setStep("waiting_url");
      await getEngine().providerLogin("claude");
    },
    onError: () => setStep("idle"),
  });

  const logout = useMutation({
    mutationFn: () => getEngine().providerLogout("claude"),
    onSuccess: () => { setStep("idle"); qc.invalidateQueries({ queryKey: ["provider-status", "anthropic"] }); },
  });

  const copyUrl = () => {
    navigator.clipboard.writeText(loginUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ProviderShell label="Claude" sub="Anthropic · claude-sonnet-4-5" color="text-orange-600"
      isAuth={isAuth} isLoading={isLoading} onRefresh={() => refetch()}>

      <p className="text-xs text-muted-foreground mb-3">
        {isAuth ? `Connected · ${status?.cliName}` : "Not connected"}
      </p>

      {!isAuth && isInstalled && (
        <>
          {step === "idle" && (
            <button
              onClick={() => startLogin.mutate()}
              disabled={startLogin.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground disabled:opacity-50 hover:opacity-90"
            >
              {startLogin.isPending
                ? <><Loader2 className="size-3.5 animate-spin" /> Starting…</>
                : "Connect Claude"}
            </button>
          )}

          {step === "waiting_url" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Waiting for authorization URL…
              <button onClick={() => setStep("idle")} className="text-xs underline ml-auto">Cancel</button>
            </div>
          )}

          {step === "waiting_user" && loginUrl && (
            <div className="space-y-3">
              {/* Steps indicator */}
              <div className="flex items-center gap-2 text-xs">
                <span className={`flex items-center justify-center size-5 rounded-full font-bold text-white shrink-0 ${codeStep === "open" ? "bg-orange-500" : "bg-green-500"}`}>
                  {codeStep === "paste" ? <Check className="size-3" /> : "1"}
                </span>
                <span className={codeStep === "open" ? "font-medium text-foreground" : "text-muted-foreground"}>
                  Abrir página y copiar código
                </span>
                <span className="text-muted-foreground mx-1">→</span>
                <span className={`flex items-center justify-center size-5 rounded-full font-bold shrink-0 ${codeStep === "paste" ? "bg-orange-500 text-white" : "bg-muted text-muted-foreground"}`}>2</span>
                <span className={codeStep === "paste" ? "font-medium text-foreground" : "text-muted-foreground"}>
                  Pegar código aquí
                </span>
              </div>

              {codeStep === "open" && (
                <>
                  <a
                    href={loginUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setTimeout(() => setCodeStep("paste"), 1500)}
                    className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-orange-500 text-white text-sm font-medium hover:bg-orange-600"
                  >
                    <ExternalLink className="size-4" />
                    Abrir página de Claude
                  </a>

                  <div className="flex items-center gap-2 rounded-lg bg-muted/50 border border-border px-3 py-2">
                    <p className="text-xs text-muted-foreground truncate flex-1">{loginUrl}</p>
                    <button onClick={copyUrl} className="p-1 rounded hover:bg-accent shrink-0" title="Copiar URL">
                      {copied ? <Check className="size-3.5 text-green-500" /> : <Copy className="size-3.5 text-muted-foreground" />}
                    </button>
                  </div>

                  <button
                    onClick={() => setCodeStep("paste")}
                    className="text-xs text-primary underline w-full text-center"
                  >
                    Ya tengo el código → continuar
                  </button>
                </>
              )}

              {codeStep === "paste" && (
                <>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 space-y-1">
                    <p className="font-semibold">La página mostró un código como este:</p>
                    <p className="font-mono bg-white/70 rounded px-2 py-1 text-amber-900 break-all">
                      pFi8NDsM…MQXt5us
                    </p>
                    <p className="mt-1">Pégalo a continuación:</p>
                  </div>

                  <div className="flex gap-2">
                    <input
                      autoFocus
                      type="text"
                      value={authCode}
                      onChange={(e) => setAuthCode(e.target.value)}
                      placeholder="Pega el código aquí…"
                      className="flex-1 text-xs rounded-lg border border-border bg-background px-3 py-2 outline-none focus:border-primary font-mono"
                    />
                    <button
                      disabled={!authCode.trim()}
                      onClick={async () => {
                        // POST /v1/providers/claude/login/code { code }
                        // Engine escribe el código al stdin del proceso claude auth login
                        try {
                          await getEngine().submitProviderLoginCode("claude", authCode.trim());
                        } catch { /* engine emitirá ProviderLoginComplete vía WS */ }
                        setAuthCode("");
                        setTimeout(() => {
                          refetch();
                          qc.invalidateQueries({ queryKey: ["provider-status", "anthropic"] });
                        }, 2000);
                      }}
                      className="px-3 py-2 text-xs rounded-lg bg-primary text-primary-foreground disabled:opacity-40 shrink-0"
                    >
                      Verificar
                    </button>
                  </div>

                  <button onClick={() => setCodeStep("open")} className="text-xs text-muted-foreground underline">
                    ← Volver
                  </button>
                </>
              )}

              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Loader2 className="size-3.5 animate-spin" />
                Esperando autorización…
                <button onClick={() => refetch()} className="underline ml-auto">Verificar ahora</button>
              </div>

              <button onClick={() => setStep("idle")} className="text-xs text-muted-foreground underline w-full text-center">
                Cancelar
              </button>
            </div>
          )}

          {startLogin.isError && (
            <div className="flex items-center gap-2 mt-2">
              <p className="text-xs text-destructive flex-1">
                {startLogin.error instanceof Error ? startLogin.error.message : "Login failed."}
              </p>
              <button onClick={() => startLogin.mutate()} className="text-xs text-primary underline shrink-0">Retry</button>
            </div>
          )}
        </>
      )}

      {isAuth && (
        <button onClick={() => logout.mutate()} disabled={logout.isPending}
          className="text-xs text-muted-foreground underline hover:text-destructive">
          {logout.isPending ? "Disconnecting…" : "Disconnect"}
        </button>
      )}
    </ProviderShell>
  );
}

// ─── Gemini card ──────────────────────────────────────────────────────────────

function GeminiCard({ enabled }: { enabled: boolean }) {
  const qc = useQueryClient();
  const [key, setKey] = useState("");
  const { data: status, isLoading, refetch } = useProviderStatus("gemini", enabled);
  const isAuth = status?.authState === "authenticated";
  const isInstalled = status?.cliInstalled ?? false;

  const save = useMutation({
    mutationFn: () => getEngine().setGeminiApiKey(key),
    onSuccess: () => { setKey(""); qc.invalidateQueries({ queryKey: ["provider-status", "gemini"] }); },
  });

  const logout = useMutation({
    mutationFn: () => getEngine().providerLogout("gemini"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["provider-status", "gemini"] }),
  });

  return (
    <ProviderShell label="Gemini" sub="Google · gemini-2.0-flash" color="text-blue-600"
      isAuth={isAuth} isLoading={isLoading} onRefresh={() => refetch()}>

      <p className="text-xs text-muted-foreground mb-3">
        {isAuth ? "Connected" : "Not connected"}
      </p>

      {!isAuth && isInstalled && (
        <div className="flex gap-2">
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && key.trim() && save.mutate()}
            placeholder="Paste Gemini API key…"
            className="flex-1 text-sm rounded-lg border border-border bg-background px-3 py-2 outline-none focus:border-primary"
          />
          <button
            disabled={!key.trim() || save.isPending}
            onClick={() => save.mutate()}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
          >
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save"}
          </button>
        </div>
      )}

      {isAuth && (
        <button onClick={() => logout.mutate()} disabled={logout.isPending}
          className="text-xs text-muted-foreground underline hover:text-destructive">
          {logout.isPending ? "Disconnecting…" : "Disconnect"}
        </button>
      )}
    </ProviderShell>
  );
}
