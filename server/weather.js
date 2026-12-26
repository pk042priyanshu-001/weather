// Talks to WeatherAPI.com. Runs only on the server (Vite dev server or a
// Netlify function), so the API key never reaches the browser.
import { withIndianBorders } from "./india-borders.js";

const BASE = "https://api.weatherapi.com/v1";
const TTL = { forecast: 10 * 60_000, search: 24 * 60 * 60_000 };
const cache = new Map();

const pick = (source, keys) =>
  Object.fromEntries(keys.filter((k) => source?.[k] !== undefined).map((k) => [k, source[k]]));

const HOUR = [
  "time_epoch", "time", "temp_c", "is_day", "condition", "wind_kph", "wind_degree", "wind_dir",
  "gust_kph", "pressure_mb", "precip_mm", "snow_cm", "humidity", "cloud", "feelslike_c",
  "dewpoint_c", "vis_km", "uv", "chance_of_rain", "chance_of_snow", "air_quality",
];
const DAY = [
  "maxtemp_c", "mintemp_c", "totalprecip_mm", "totalsnow_cm", "maxwind_kph", "avghumidity",
  "daily_chance_of_rain", "daily_chance_of_snow", "condition", "uv",
];

const slim = (d) => ({
  location: withIndianBorders(d.location),
  current: pick(d.current, [...HOUR, "last_updated", "last_updated_epoch"]),
  days: d.forecast.forecastday.map((f) => ({
    date: f.date,
    ...pick(f.day, DAY),
    astro: f.astro,
    hours: f.hour.map((h) => pick(h, HOUR)),
  })),
  alerts: (d.alerts?.alert ?? []).map((a) =>
    pick(a, ["headline", "event", "severity", "areas", "effective", "expires", "desc", "instruction"]),
  ),
});

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// WeatherAPI usually answers in about a second but sometimes stalls or fails
// for a moment. Ask a second time when that happens and use the first good reply.
async function fetchQuickly(url) {
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(9_000)]);
  const load = async () => {
    const res = await fetch(url, { signal });
    const body = await res.json();
    if (res.status >= 500) throw new Error(`WeatherAPI replied ${res.status}`);
    return { ok: res.ok, body };
  };
  let timer;
  const first = load();
  const second = new Promise((resolve, reject) => {
    const again = () => load().then(resolve, reject);
    timer = setTimeout(again, 2_200);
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

async function call(path, params, key) {
  let res;
  try {
    res = await fetchQuickly(`${BASE}/${path}.json?${new URLSearchParams({ key, ...params })}`);
  } catch {
    throw new ApiError(504, "The weather service did not answer. Try again in a moment.");
  }
  const { body } = res;
  if (res.ok && body) return body;
  const code = body?.error?.code;
  if (code === 1006) throw new ApiError(404, NO_DATA);
  if (code === 2007) throw new ApiError(429, "This month's weather requests are used up.");
  if ([1002, 2006, 2008, 2009].includes(code)) throw new ApiError(502, "The WeatherAPI key was rejected.");
  throw new ApiError(502, "The weather service had a problem. Try again in a moment.");
}

// Keeps the promise, not just the answer, so people asking for the same city
// at the same moment share one request.
function cached(id, ttl, load) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const entry = { at: Date.now(), value: load() };
  entry.value.catch(() => cache.get(id) === entry && cache.delete(id));
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(id, entry);
  return entry.value;
}

const search = (q, key) =>
  cached(`s:${q.toLowerCase()}`, TTL.search, async () => {
    // WeatherAPI misses many Indian cities by name alone ("Leh" gives only
    // Le Havre, "Delhi" only a town in Canada), so ask for India as well.
    const [indian, anywhere] = await Promise.all([
      call("search", { q: `${q} india` }, key),
      call("search", { q }, key),
    ]);
    const matches = indian.filter(
      (p) => p.country === "India" && p.name.toLowerCase().startsWith(q.toLowerCase()),
    );
    const found = [...matches, ...anywhere].map(withIndianBorders);
    return [...new Map(found.map((p) => [p.id, pick(p, ["id", "name", "region", "country"])])).values()];
  });

// Two decimals is about 1 km: enough for weather, and nearby requests can
// share one cached answer.
const tidy = (q) => (q.startsWith("id:") ? q : q.split(",").map((n) => Number(n).toFixed(2)).join(","));

const NO_DATA = "There is no weather data for that spot. Try a place on land.";

// Out at sea WeatherAPI can answer with a village hundreds of km away.
const isFar = (q, { lat, lon }) => {
  if (q.startsWith("id:")) return false;
  const [a, b] = q.split(",").map(Number);
  const east = (((lon - b + 540) % 360) - 180) * Math.cos((a * Math.PI) / 180);
  return Math.hypot(lat - a, east) * 111 > 80;
};

const forecast = (q, key) =>
  cached(`f:${q}`, TTL.forecast, async () => {
    // Plans that allow fewer days return fewer; the page shows what arrives.
    const data = await call("forecast", { q, days: 14, aqi: "yes", alerts: "yes" }, key);
    if (isFar(q, data.location)) throw new ApiError(404, NO_DATA);
    return slim(data);
  });

export async function handle(url, key) {
  const q = (url.searchParams.get("q") ?? "").trim();
  try {
    if (!key) throw new ApiError(500, "WEATHERAPI_KEY is not set. Add it to .env and restart.");
    if (url.pathname === "/api/search") {
      if (q.length < 2 || q.length > 80) throw new ApiError(400, "Type at least two letters.");
      return { status: 200, body: await search(q, key) };
    }
    if (url.pathname === "/api/forecast") {
      if (!/^(id:\d{1,12}|-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?)$/.test(q)) {
        throw new ApiError(400, "Pick a place from the search results.");
      }
      return { status: 200, body: await forecast(tidy(q), key) };
    }
    throw new ApiError(404, "Not found.");
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    return { status: error.status ?? 500, body: { error: error.status ? error.message : "Something went wrong." } };
  }
}
