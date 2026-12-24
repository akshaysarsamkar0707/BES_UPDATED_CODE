export function scheduleRequest(signal: AbortSignal, start: () => void): void {
  queueMicrotask(() => {
    if (!signal.aborted) start();
  });
}
