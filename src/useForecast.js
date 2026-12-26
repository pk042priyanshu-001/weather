import { useCallback, useEffect, useRef, useState } from "react";

const REFRESH = 10 * 60_000;

// Loads a place and keeps it fresh. While a new place loads, or if a refresh
// fails, the last good forecast stays on screen.
export function useForecast(place, onUnavailable) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null); // { message, place, final }
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const fetchedAt = useRef(0);
  const shown = useRef(null);
  const lastAttempt = useRef(0);
  const giveUp = useRef(onUnavailable);
  giveUp.current = onUnavailable;
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    // Returning to the place already on screen needs no new request.
    const asked = attempt !== lastAttempt.current;
    lastAttempt.current = attempt;
    if (!asked && shown.current?.q === place.q && Date.now() - fetchedAt.current < REFRESH) return setLoading(false);

    const abort = new AbortController();
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/forecast?q=${encodeURIComponent(place.q)}`, { signal: abort.signal });
        const body = await res.json();
        if (!res.ok) throw Object.assign(new Error(body.error), { final: res.status === 404 });
        fetchedAt.current = Date.now();
        shown.current = place;
        setData({ ...body, location: { ...body.location, name: place.name ?? body.location.name }, q: place.q });
        setError(null);
      } catch (e) {
        if (abort.signal.aborted) return;
        const offline = e instanceof TypeError || e instanceof SyntaxError;
        setError({
          message: offline ? "Could not reach the weather service. Check your connection." : e.message,
          place,
          final: Boolean(e.final),
        });
        // A new place that has no data: go back to the one on screen.
        if (shown.current && shown.current.q !== place.q) giveUp.current(shown.current);
      }
      setLoading(false);
    })();
    return () => abort.abort();
  }, [place, attempt]);

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden && Date.now() - fetchedAt.current > REFRESH) retry();
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", retry);
    };
  }, [retry]);

  const clearError = useCallback(() => setError(null), []);
  return { data, error, loading, retry, clearError };
}
