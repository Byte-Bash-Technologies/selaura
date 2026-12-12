import { useEffect, useState } from 'react';

/**
 * Suppresses skeleton loaders for fast responses.
 *
 * A request that resolves in under `delayMs` (cached data, local API, quick
 * navigation) renders its content directly instead of flashing a skeleton for
 * a frame or two. The skeleton only appears once the request has been in
 * flight long enough that the wait is actually perceptible.
 *
 * Each new in-flight request gets a cycle id, so a skeleton earned by an
 * earlier request never carries over into the next one. The id is advanced
 * during render (React's documented "adjust state when props change" pattern);
 * the visible flag is only ever set from a timer callback, so no state is set
 * synchronously inside an effect body.
 */
export function useDelayedLoading(loading: boolean, delayMs = 300): boolean {
  const [wasLoading, setWasLoading] = useState(loading);
  const [cycle, setCycle] = useState(0);
  const [elapsedCycle, setElapsedCycle] = useState(-1);

  if (loading !== wasLoading) {
    setWasLoading(loading);
    if (loading) setCycle(c => c + 1);
  }

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setElapsedCycle(cycle), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs, cycle]);

  return loading && elapsedCycle === cycle;
}

export default useDelayedLoading;
