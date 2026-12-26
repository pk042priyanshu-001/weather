import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Search from "./components/Search.jsx";
import Sky from "./components/Sky.jsx";
import { sceneFor } from "./lib/scene.js";

const WeatherMap = lazy(() => import("./components/WeatherMap.jsx"));

const NEW_DELHI = "id:1126581";
const AIR = ["Good", "Moderate", "Unhealthy for sensitive groups", "Unhealthy", "Very unhealthy", "Hazardous"];
const uvLabel = (uv) => (uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme");
const deg = (v) => `${Math.round(v)}°`;

// The API sends local times as plain text, so format them without a time zone.
const asDate = (text) => new Date(`${text.slice(0, 10)}T${(text.slice(11) || "00:00").padStart(5, "0")}:00Z`);
const format = (text, options) => asDate(text).toLocaleString("en-US", { timeZone: "UTC", ...options });

const savedPlace = () => {
  try {
    return localStorage.getItem("place") || NEW_DELHI;
  } catch {
    return NEW_DELHI;
  }
};

export default function App() {
  const [place, setPlace] = useState(savedPlace);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [moving, setMoving] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    (async () => {
      try {
        const res = await fetch(`/api/forecast?q=${encodeURIComponent(place)}`, { signal: abort.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setData(body);
        try {
          localStorage.setItem("place", place);
        } catch { /* private browsing: just don't remember the city */ }
      } catch (e) {
        if (abort.signal.aborted) return;
        setError(e instanceof TypeError || e instanceof SyntaxError ? "Could not load the weather. Check your connection." : e.message);
      }
      setLoading(false);
    })();
    return () => abort.abort();
  }, [place, attempt]);

  useEffect(() => {
    const timer = setInterval(() => setAttempt((n) => n + 1), 15 * 60_000);
    return () => clearInterval(timer);
  }, []);

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) return setError("This browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPlace(`${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`),
      () => setError("Location is blocked or unavailable. Search for your city instead."),
      { timeout: 10_000 },
    );
  }, []);

  const scene = useMemo(() => {
    if (!data) return null;
    const { location, current } = data;
    return sceneFor({ ...current, time_epoch: location.localtime_epoch }, location.lat, location.lon);
  }, [data]);

  return (
    <>
      <Sky scene={scene} moving={moving} />
      <header>
        <p className="brand">Pritiyar Weather</p>
        <Search onPick={setPlace} />
        <button onClick={useMyLocation}>Use my location</button>
      </header>
      <main aria-busy={loading}>
        {error && (
          <div className="panel notice" role="alert">
            <p>{error}</p>
            <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </div>
        )}
        {!data && !error && <p className="loading" role="status">Loading the weather…</p>}
        {data && <Weather data={data} />}
      </main>
      <footer>
        <p>
          Weather data by <a href="https://www.weatherapi.com/" target="_blank" rel="noreferrer">WeatherAPI.com</a>.
          Created by <a href="https://pk042priyanshu-portfolio.netlify.app/" target="_blank" rel="noreferrer">Priyanshu Katiyar</a>.
        </p>
        <button onClick={() => setMoving((m) => !m)}>{moving ? "Pause the sky" : "Animate the sky"}</button>
      </footer>
    </>
  );
}

function Weather({ data }) {
  const { location, current, days, alerts } = data;
  const today = days[0];
  const air = current.air_quality;
  const hours = days
    .flatMap((d) => d.hours)
    .filter((h) => h.time_epoch > location.localtime_epoch - 3600)
    .slice(0, 24);

  const details = [
    ["Wind", `${Math.round(current.wind_kph)} km/h`, `From ${current.wind_dir}, gusts ${Math.round(current.gust_kph)} km/h`],
    ["Humidity", `${current.humidity}%`, `Dew point ${deg(current.dewpoint_c)}`],
    ["UV index", Math.round(current.uv), uvLabel(Math.round(current.uv))],
    ["Visibility", `${current.vis_km} km`, `Cloud cover ${current.cloud}%`],
    ["Pressure", `${Math.round(current.pressure_mb)} hPa`, `Rain now ${current.precip_mm} mm`],
    ["Sun", today.astro.sunrise, `Sets ${today.astro.sunset}`],
    ["Moon", today.astro.moon_phase, `${today.astro.moon_illumination}% lit`],
  ];
  if (air?.["us-epa-index"]) {
    details.unshift([
      "Air quality",
      AIR[air["us-epa-index"] - 1],
      `PM2.5 ${Math.round(air.pm2_5)}, PM10 ${Math.round(air.pm10)} µg/m³`,
    ]);
  }

  return (
    <>
      <section className="now">
        <h1>{location.name}</h1>
        <p>
          {[location.region, location.country].filter((v) => v && v !== location.name).join(", ")}
          <br />
          {format(location.localtime, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}
        </p>
        <p className="temp">{deg(current.temp_c)}</p>
        <p className="condition">{current.condition.text}</p>
        <p>
          Feels like {deg(current.feelslike_c)}. High {deg(today.maxtemp_c)}, low {deg(today.mintemp_c)}.
        </p>
      </section>

      {alerts.map((alert, i) => (
        <details className="panel" key={i}>
          <summary>{alert.headline || alert.event}</summary>
          <p>{alert.desc}</p>
          <p>{alert.instruction}</p>
        </details>
      ))}

      <section className="panel">
        <h2>Next {hours.length} hours</h2>
        <ol className="hours" tabIndex={0} aria-label="Hourly forecast">
          {hours.map((h, i) => (
            <li key={h.time_epoch}>
              <span>{i === 0 ? "Now" : format(h.time, { hour: "numeric" })}</span>
              <img src={h.condition.icon} alt={h.condition.text} width="48" height="48" loading="lazy" />
              <strong>{deg(i === 0 ? current.temp_c : h.temp_c)}</strong>
              <span className="rain">{Math.max(h.chance_of_rain, h.chance_of_snow)}%</span>
            </li>
          ))}
        </ol>
        <p className="hint">Percentages show the chance of rain or snow.</p>
      </section>

      <section className="panel">
        <h2>Next {days.length} days</h2>
        <ol className="days">
          {days.map((d, i) => (
            <li key={d.date}>
              <span className="day">{i === 0 ? "Today" : format(d.date, { weekday: "short", day: "numeric" })}</span>
              <img src={d.condition.icon} alt="" width="40" height="40" loading="lazy" />
              <span className="text">{d.condition.text}</span>
              <span className="rain">{Math.max(d.daily_chance_of_rain, d.daily_chance_of_snow)}%</span>
              <span className="range"><strong>{deg(d.maxtemp_c)}</strong> {deg(d.mintemp_c)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel">
        <h2>Weather map</h2>
        <Suspense fallback={<div className="map" />}>
          <WeatherMap location={location} />
        </Suspense>
      </section>

      <section className="panel">
        <h2>Right now</h2>
        <dl className="details">
          {details.map(([name, value, note]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
              <dd className="note">{note}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
