import { useSyncExternalStore } from "react";

let activeRequests = 0;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getActiveRequestCount() {
  return activeRequests;
}

function getServerSnapshot() {
  return 0;
}

export function startRequest() {
  activeRequests += 1;
  notify();
}

export function finishRequest() {
  activeRequests = Math.max(0, activeRequests - 1);
  notify();
}

export function useActiveRequests() {
  return useSyncExternalStore(subscribe, getActiveRequestCount, getServerSnapshot);
}
