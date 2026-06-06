import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initEngine, useEngineReady } from "./lib/engine";
import { Shell } from "./components/shell";

const ENGINE_URL = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ENGINE_URL ?? "";
const ENGINE_TOKEN = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ENGINE_TOKEN ?? "";

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 2 } },
});

export function App() {
  return (
    <QueryClientProvider client={qc}>
      <BootGate />
    </QueryClientProvider>
  );
}

function BootGate() {
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    if (ENGINE_URL && ENGINE_TOKEN) {
      initEngine(ENGINE_URL, ENGINE_TOKEN);
    }
    setBooted(true);
  }, []);

  if (!booted) return null;
  return <AppRouter />;
}

function AppRouter() {
  const ready = useEngineReady();

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Connecting to Houston…</p>
      </div>
    );
  }

  return <Shell />;
}
