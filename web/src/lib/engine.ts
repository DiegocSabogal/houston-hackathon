import { useSyncExternalStore } from "react";
import { HoustonClient, EngineWebSocket } from "@houston-ai/engine-client";

let client: HoustonClient | null = null;
let ws: EngineWebSocket | null = null;

const listeners = new Set<() => void>();
function notify() { for (const fn of listeners) fn(); }

export function initEngine(baseUrl: string, token: string) {
  client = new HoustonClient({ baseUrl, token });
  ws = new EngineWebSocket(client);
  ws.connect();
  notify();
}

export function getEngine(): HoustonClient {
  if (!client) throw new Error("Engine not initialized");
  return client;
}

export function getWs(): EngineWebSocket {
  if (!ws) throw new Error("Engine WS not initialized");
  return ws;
}

export function isEngineReady() { return client !== null; }

export function subscribeReady(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useEngineReady() {
  return useSyncExternalStore(subscribeReady, isEngineReady, isEngineReady);
}
