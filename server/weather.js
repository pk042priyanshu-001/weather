// Talks to WeatherAPI.com. Runs only on the server (Vite dev server or a
// Netlify function), so the API key never reaches the browser.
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
  location: d.location,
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

async function call(path, params, key) {
  let res;
  try {
    res = await fetch(`${BASE}/${path}.json?${new URLSearchParams({ key, ...params })}`, {
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new ApiError(504, "The weather service did not answer. Try again in a moment.");
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body) return body;
  const code = body?.error?.code;
  if (code === 1006) throw new ApiError(404, "No place found with that name.");
  if (code === 2007) throw new ApiError(429, "This month's weather requests are used up.");
  if ([1002, 2006, 2008, 2009].includes(code)) throw new ApiError(502, "The WeatherAPI key was rejected.");
  throw new ApiError(502, "The weather service had a problem. Try again in a moment.");
}

async function cached(id, ttl, load) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = await load();
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(id, { at: Date.now(), value });
  return value;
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
    const found = [...matches, ...anywhere];
    return [...new Map(found.map((p) => [p.id, pick(p, ["id", "name", "region", "country"])])).values()];
  });

const forecast = (q, key) =>
  cached(`f:${q}`, TTL.forecast, async () =>
    // Plans that allow fewer days return fewer; the page shows what arrives.
    slim(await call("forecast", { q, days: 14, aqi: "yes", alerts: "yes" }, key)),
  );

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
      return { status: 200, body: await forecast(q, key) };
    }
    throw new ApiError(404, "Not found.");
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    return { status: error.status ?? 500, body: { error: error.status ? error.message : "Something went wrong." } };
  }
}
