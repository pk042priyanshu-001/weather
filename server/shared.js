const cache = new Map();

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Services sometimes stall or fail for a moment. Ask a second time when that happens and use the first good reply.
export async function fetchQuickly(url, patience = 2_200) {
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(9_000)]);
  const load = async () => {
    const res = await fetch(url, { signal });
    const body = await res.json();
    if (res.status >= 500) throw new Error(`Service replied ${res.status}`);
    return { ok: res.ok, body };
  };
  let timer;
  const first = load();
  const second = new Promise((resolve, reject) => {
    const again = () => load().then(resolve, reject);
    timer = setTimeout(again, patience);
    first.catch(() => {
      clearTimeout(timer);
      if (signal.aborted) reject(signal.reason);
      else timer = setTimeout(again, 250);
    });
  });
  try {
    return await Promise.any([first, second]);
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}

// Keeps the promise, not just the answer, so people asking for the same city
// at the same moment share one request.
export function cached(id, ttl, load) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const entry = { at: Date.now(), value: load() };
  entry.value.catch(() => cache.get(id) === entry && cache.delete(id));
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(id, entry);
  return entry.value;
}
