// Integrations tab — muestra galería completa, login como banner superior.

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, CheckCircle2, Loader2, Search, RefreshCw, LogOut, AlertCircle, X } from "lucide-react";
import { getEngine, useEngineReady } from "../lib/engine";

const CATEGORIES = [
  "Todas",
  "Productivity",
  "Communication",
  "Developer Tools",
  "CRM",
  "Marketing",
  "Finance",
  "HR",
];

export function IntegrationsTab() {
  const ready = useEngineReady();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todas");
  const [loginDismissed, setLoginDismissed] = useState(false);

  const { data: status, refetch: refetchStatus } = useQuery({
    queryKey: ["composio-status"],
    enabled: ready,
    queryFn: () => getEngine().composioStatus(),
    refetchInterval: 10_000,
  });

  const isOk = status?.status === "ok";
  const needsInstall = status?.status === "not_installed";
  const needsAuth = status?.status === "needs_auth";

  const { data: apps, isLoading: appsLoading } = useQuery({
    queryKey: ["composio-apps"],
    enabled: ready && isOk,
    queryFn: () => getEngine().composioListApps(),
    staleTime: 60_000,
  });

  const { data: connections, refetch: refetchConnections } = useQuery({
    queryKey: ["composio-connections"],
    enabled: ready && isOk,
    queryFn: () => getEngine().composioListConnections(),
    refetchInterval: 6_000,
  });

  const connectedSet = new Set((connections ?? []).map((c) => c.toLowerCase()));

  const filtered = (apps ?? []).filter((a) => {
    const matchSearch = !search ||
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.toolkit.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const connected = filtered.filter((a) => connectedSet.has(a.toolkit.toLowerCase()));
  const notConnected = filtered.filter((a) => !connectedSet.has(a.toolkit.toLowerCase()));

  const connectApp = useMutation({
    mutationFn: async (toolkit: string) => {
      const res = await getEngine().composioConnectApp(toolkit);
      window.open(res.redirect_url, "_blank", "width=600,height=700");
      await getEngine().composioWatchConnection(toolkit);
      return res;
    },
    onSuccess: () => {
      setTimeout(() => refetchConnections(), 3_000);
      setTimeout(() => refetchConnections(), 8_000);
      setTimeout(() => refetchConnections(), 15_000);
    },
  });

  const logout = useMutation({
    mutationFn: () => getEngine().composioLogout(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["composio-status"] }),
  });

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-semibold">Integraciones</h2>
            {isOk && status?.email && (
              <p className="text-xs text-muted-foreground">{status.email}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isOk && (
              <>
                <span className="text-xs text-muted-foreground">{connectedSet.size} conectadas</span>
                <button onClick={() => refetchConnections()} className="p-1 rounded hover:bg-accent" title="Actualizar">
                  <RefreshCw className="size-3.5 text-muted-foreground" />
                </button>
                <button onClick={() => logout.mutate()} className="p-1 rounded hover:bg-accent" title="Cerrar sesión Composio">
                  <LogOut className="size-3.5 text-muted-foreground" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search + category */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar apps…"
              className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-border bg-muted/40 outline-none focus:border-primary"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="text-sm rounded-lg border border-border bg-muted/40 px-2 py-1.5 outline-none focus:border-primary"
          >
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Auth banner — no bloquea, solo avisa */}
      {!isOk && !loginDismissed && (
        <ComposioBanner
          needsInstall={needsInstall}
          needsAuth={needsAuth}
          onDone={() => qc.invalidateQueries({ queryKey: ["composio-status"] })}
          onDismiss={() => setLoginDismissed(true)}
          refetchStatus={refetchStatus}
        />
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {!isOk && (
          <PreviewGallery onLoginNeeded={() => setLoginDismissed(false)} />
        )}

        {isOk && appsLoading && (
          <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" />
            <span className="text-sm">Cargando apps…</span>
          </div>
        )}

        {isOk && !appsLoading && (
          <>
            {/* Connected section */}
            {connected.length > 0 && (
              <section className="mb-6">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Conectadas · {connected.length}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {connected.map((app) => (
                    <AppCard
                      key={app.toolkit}
                      app={app}
                      connected
                      connecting={false}
                      onConnect={() => {}}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* All apps */}
            <section>
              {!search && (
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Explorar todas las apps · {notConnected.length}
                </p>
              )}
              {notConnected.length === 0 && search && (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Sin resultados para "{search}"
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {notConnected.map((app) => (
                  <AppCard
                    key={app.toolkit}
                    app={app}
                    connected={false}
                    connecting={connectApp.isPending && connectApp.variables === app.toolkit}
                    onConnect={() => connectApp.mutate(app.toolkit)}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Auth banner (no bloquea la vista) ───────────────────────────────────────

function ComposioBanner({
  needsInstall,
  needsAuth,
  onDone,
  onDismiss,
  refetchStatus,
}: {
  needsInstall: boolean;
  needsAuth: boolean;
  onDone: () => void;
  onDismiss: () => void;
  refetchStatus: () => void;
}) {
  const [step, setStep] = useState<"idle" | "waiting">("idle");
  const [loginUrl, setLoginUrl] = useState("");
  const [cliKey, setCliKey] = useState("");

  const install = useMutation({
    mutationFn: () => getEngine().composioInstallCli(),
    onSuccess: onDone,
  });

  const startLogin = useMutation({
    mutationFn: () => getEngine().composioStartLogin(),
    onSuccess: (res) => {
      setLoginUrl(res.login_url);
      setCliKey(res.cli_key);
      setStep("waiting");
      window.open(res.login_url, "_blank");
    },
  });

  const completeLogin = useMutation({
    mutationFn: () => getEngine().composioCompleteLogin(cliKey),
    onSuccess: onDone,
  });

  return (
    <div className="mx-6 mt-3 shrink-0">
      <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
        <AlertCircle className="size-4 text-amber-600 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          {needsInstall && (
            <div className="flex items-center gap-3">
              <p className="text-sm text-amber-800">
                Composio no está instalado — necesario para conectar Gmail, Calendar y más.
              </p>
              <button
                onClick={() => install.mutate()}
                disabled={install.isPending}
                className="shrink-0 text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {install.isPending ? <Loader2 className="size-3 animate-spin" /> : "Instalar"}
              </button>
            </div>
          )}

          {needsAuth && step === "idle" && (
            <div className="flex items-center gap-3">
              <p className="text-sm text-amber-800">
                Conecta Composio para activar las integraciones.
              </p>
              <button
                onClick={() => startLogin.mutate()}
                disabled={startLogin.isPending}
                className="shrink-0 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {startLogin.isPending
                  ? <Loader2 className="size-3 animate-spin" />
                  : <ExternalLink className="size-3" />}
                Conectar
              </button>
            </div>
          )}

          {needsAuth && step === "waiting" && (
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-sm text-amber-800 flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" />
                Completa el login en la pestaña abierta…
              </p>
              <a href={loginUrl} target="_blank" rel="noopener noreferrer"
                className="text-xs text-amber-700 underline shrink-0">
                Abrir de nuevo
              </a>
              <button
                onClick={() => completeLogin.mutate()}
                disabled={completeLogin.isPending}
                className="shrink-0 text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {completeLogin.isPending ? "Verificando…" : "Ya lo completé ✓"}
              </button>
              <button onClick={() => { refetchStatus(); }} className="text-xs text-amber-600 underline">
                Actualizar
              </button>
            </div>
          )}
        </div>
        <button onClick={onDismiss} className="p-0.5 rounded hover:bg-amber-100 shrink-0">
          <X className="size-3.5 text-amber-500" />
        </button>
      </div>
    </div>
  );
}

// ─── Preview gallery (sin auth) ──────────────────────────────────────────────

const PREVIEW_APPS = [
  { name: "Gmail", toolkit: "gmail", logo: "https://upload.wikimedia.org/wikipedia/commons/7/7e/Gmail_icon_%282020%29.svg", description: "Envía y lee correos desde el agente." },
  { name: "Google Calendar", toolkit: "googlecalendar", logo: "https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg", description: "Crea y consulta eventos del calendario." },
  { name: "Slack", toolkit: "slack", logo: "https://upload.wikimedia.org/wikipedia/commons/d/d5/Slack_icon_2019.svg", description: "Envía mensajes a canales y usuarios." },
  { name: "GitHub", toolkit: "github", logo: "https://upload.wikimedia.org/wikipedia/commons/9/91/Octicons-mark-github.svg", description: "Gestiona issues, PRs y repositorios." },
  { name: "Notion", toolkit: "notion", logo: "https://upload.wikimedia.org/wikipedia/commons/4/45/Notion_app_logo.png", description: "Lee y edita páginas de Notion." },
  { name: "Linear", toolkit: "linear", logo: "https://seeklogo.com/images/L/linear-app-logo-3399A55D60-seeklogo.com.png", description: "Gestiona tareas e issues del equipo." },
  { name: "HubSpot", toolkit: "hubspot", logo: "", description: "CRM — contactos, deals y pipeline." },
  { name: "Jira", toolkit: "jira", logo: "", description: "Gestiona sprints, epics e issues." },
];

function PreviewGallery({ onLoginNeeded }: { onLoginNeeded: () => void }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
        Apps disponibles · 1000+
      </p>
      <div className="grid grid-cols-2 gap-2 opacity-70">
        {PREVIEW_APPS.map((app) => (
          <button
            key={app.toolkit}
            onClick={onLoginNeeded}
            className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card text-left hover:border-primary/40 transition-colors"
          >
            {app.logo ? (
              <img src={app.logo} alt={app.name} className="size-8 rounded object-contain shrink-0" />
            ) : (
              <div className="size-8 rounded bg-muted flex items-center justify-center text-xs font-bold shrink-0">
                {app.name[0]}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium">{app.name}</p>
              <p className="text-xs text-muted-foreground truncate">{app.description}</p>
            </div>
          </button>
        ))}
      </div>
      <p className="text-xs text-center text-muted-foreground mt-4">
        Conecta Composio para ver las 998 apps disponibles y activar integraciones.
      </p>
    </div>
  );
}

// ─── App card ────────────────────────────────────────────────────────────────

function AppCard({
  app, connected, connecting, onConnect,
}: {
  app: { toolkit: string; name: string; description: string; logo_url: string };
  connected: boolean;
  connecting: boolean;
  onConnect: () => void;
}) {
  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
      connected ? "border-green-300 bg-green-50/40" : "border-border bg-card hover:border-primary/30"
    }`}>
      {app.logo_url ? (
        <img src={app.logo_url} alt={app.name} className="size-8 rounded object-contain shrink-0" />
      ) : (
        <div className="size-8 rounded bg-muted flex items-center justify-center text-xs font-bold shrink-0">
          {app.name[0]}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{app.name}</p>
        <p className="text-xs text-muted-foreground truncate">{app.description}</p>
      </div>
      {connected ? (
        <CheckCircle2 className="size-4 text-green-500 shrink-0" />
      ) : (
        <button
          onClick={onConnect}
          disabled={connecting}
          className="shrink-0 p-1.5 rounded-lg border border-border hover:bg-accent hover:border-primary/40 transition-colors disabled:opacity-50"
          title={`Conectar ${app.name}`}
        >
          {connecting
            ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
            : <span className="text-xs text-muted-foreground font-medium">+ Conectar</span>}
        </button>
      )}
    </div>
  );
}
