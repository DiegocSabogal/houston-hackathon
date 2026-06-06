// Connect screen — direct VPS connection (hackathon mode).
//
// If VITE_ENGINE_URL + VITE_ENGINE_TOKEN are set at build time, auto-connects
// on mount without showing the form. Otherwise shows a manual connection form.

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RotateCw, Server } from "lucide-react";
import { initEngine } from "../lib/engine";
import { savePaired } from "../lib/storage";
import { HoustonHelmet } from "@houston-ai/core";

const ENV_URL = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ENGINE_URL?.trim() ?? "";
const ENV_TOKEN = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ENGINE_TOKEN?.trim() ?? "";

type State =
  | { kind: "idle" }
  | { kind: "connecting" }
  | { kind: "error"; message: string };

export function PairScreen() {
  const nav = useNavigate();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [url, setUrl] = useState(ENV_URL);
  const [token, setToken] = useState(ENV_TOKEN);
  const attempted = useRef(false);

  // Auto-connect if env vars are set.
  useEffect(() => {
    if (attempted.current || !ENV_URL || !ENV_TOKEN) return;
    attempted.current = true;
    connect(ENV_URL, ENV_TOKEN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function connect(baseUrl: string, engineToken: string) {
    setState({ kind: "connecting" });
    const paired = {
      baseUrl: baseUrl.replace(/\/+$/, ""),
      engineToken,
      deviceLabel: "Browser",
      tunnelId: "",
      pairedAt: new Date().toISOString(),
    };

    // Verify the engine is reachable before saving.
    fetch(`${paired.baseUrl}/v1/health`, {
      headers: { Authorization: `Bearer ${engineToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Engine returned ${res.status}`);
        return res.json();
      })
      .then((body: { status?: string }) => {
        if (body.status !== "ok") throw new Error("Unexpected engine response");
        savePaired(paired);
        initEngine(paired);
        nav("/", { replace: true });
      })
      .catch((e) => {
        setState({
          kind: "error",
          message: e instanceof Error ? e.message : "Could not reach the engine.",
        });
      });
  }

  if (state.kind === "connecting") {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-background px-6 text-center">
        <HoustonHelmet color="#737373" size={48} className="mb-4 opacity-70" />
        <div className="size-8 border-[3px] border-muted-foreground/30 border-t-primary rounded-full animate-spin mb-3" />
        <p className="text-sm text-muted-foreground">Connecting to engine…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-background px-6">
      <HoustonHelmet color="#737373" size={56} className="mb-5" />
      <h1 className="text-2xl font-semibold text-center">Houston</h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground text-center">
        Connect to your Houston engine
      </p>

      <div className="w-full max-w-sm space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">
            Engine URL
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://your-vps-ip:7777"
            className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">
            Bearer Token
          </label>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="your-engine-token"
            className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        {state.kind === "error" && (
          <p className="text-xs text-red-500 text-center">{state.message}</p>
        )}

        <button
          disabled={!url || !token}
          onClick={() => connect(url, token)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-40 active:opacity-80"
        >
          {state.kind === "error" ? (
            <>
              <RotateCw className="size-4" />
              Retry
            </>
          ) : (
            <>
              <Server className="size-4" />
              Connect
            </>
          )}
        </button>
      </div>
    </div>
  );
}
