/**
 * Runs `run` once the browser is idle (or after `timeout` ms at the latest) and returns a
 * function that cancels it. Safari has no `requestIdleCallback`, so it waits a little instead.
 */
export function whenIdle(run: () => void, timeout: number): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(run, { timeout });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, Math.min(timeout, 1500));
  return () => window.clearTimeout(handle);
}
