import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Dock from "./components/Dock.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { Icon, WeatherIcon } from "./components/Icons.jsx";
import { AirQuality, Alerts, Conditions, Days, Hourly, SunMoon } from "./components/Panels.jsx";
import News from "./components/News.jsx";
import Search from "./components/Search.jsx";
import Sky from "./components/Sky.jsx";
import { outlook, timeline } from "./lib/forecast.js";
import { ago, clockText, dateText, dayText, hourText, makeUnits, zoneOffset } from "./lib/format.js";
import { areaName, conditionText, loadNames, placeName, saveLanguage, startLanguage, t } from "./lib/i18n.js";
import { sceneFor } from "./lib/scene.js";
import { read, write } from "./lib/storage.js";
import { useForecast } from "./useForecast.js";

const ShareDialog = lazy(() => import("./components/ShareDialog.jsx"));
const WeatherMap = lazy(() => import("./components/WeatherMap.jsx"));

const NEW_DELHI = { q: "id:1126581", name: "New Delhi" };
const VALID = /^(id:\d{1,12}|-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?)$/;
const fromUrl = () => {
  const q = new URLSearchParams(window.location.search).get("place");
  if (!VALID.test(q ?? "")) return null;
  return { q, name: window.history.state?.name };
};
const firstPlace = () => {
  const last = read("last-place", null);
  return fromUrl() ?? (VALID.test(last?.q ?? "") ? last : NEW_DELHI);
};

const useNow = () => {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), 5000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

export default function App() {
  const [lang, setLang] = useState(() => startLanguage(window.location.search));
  const [, setNamed] = useState(false); // draws again once Hindi place names arrive
  const [place, setPlace] = useState(firstPlace);
  const [saved, setSaved] = useState(() => read("saved-places", []));
  const [imperial, setImperial] = useState(() => read("imperial", false));
  const [moving, setMoving] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const units = useMemo(() => makeUnits(imperial), [imperial]);

  const switchLanguage = () => {
    const next = lang === "hi" ? "en" : "hi";
    saveLanguage(next);
    setLang(next);
  };
  useEffect(() => {
    document.documentElement.lang = lang;
    if (lang === "hi") loadNames().then(() => setNamed(true), console.error);
  }, [lang]);

  const goBack = useCallback((previous) => {
    setPlace(previous);
    window.history.replaceState({ name: previous.name }, "", `?place=${previous.q}`);
  }, []);
  const { data, error, loading, retry, clearError } = useForecast(place, goBack);

  const pick = useCallback((next) => {
    clearError();
    setNotice("");
    setPlaying(false);
    setPlace(next);
    window.history.pushState({ name: next.name }, "", `?place=${next.q}`);
  }, [clearError]);

  useEffect(() => {
    const onBack = () => setPlace(fromUrl() ?? NEW_DELHI);
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  useEffect(() => setSelected(0), [data?.q]);
  useEffect(() => write("imperial", imperial), [imperial]);
  useEffect(() => write("saved-places", saved), [saved]);

  const hours = useMemo(() => (data ? timeline(data) : []), [data]);
  const index = Math.min(selected, Math.max(hours.length - 1, 0));
  const hour = hours[index];

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSelected((i) => i + 1), 550);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (playing && selected >= hours.length - 1) setPlaying(false);
  }, [playing, selected, hours.length]);

  const select = useCallback((i) => {
    setPlaying(false);
    setSelected(i);
  }, []);
  const play = () => {
    if (!playing && index >= hours.length - 1) setSelected(0);
    setPlaying((p) => !p);
  };

  const scene = useMemo(() => {
    if (!hour) return null;
    const epoch = index === 0 ? data.location.localtime_epoch : hour.time_epoch;
    return sceneFor({ ...hour, time_epoch: epoch }, data.location.lat, data.location.lon);
  }, [data, hour, index]);

  useEffect(() => {
    if (!data) return;
    write("last-place", { q: data.q, name: data.location.name });
  }, [data]);
  const title = data && `${units.temp(data.current.temp_c)} ${placeName(data.location.name)}, ${conditionText(data.current.condition, data.current.is_day === 1)} | Pritiyar Weather`;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  const useMyLocation = () => {
    if (!navigator.geolocation) return setNotice("This browser cannot share its location.");
    setNotice("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => pick({ q: `${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}` }),
      () => setNotice("Location is blocked or unavailable. Search for your city, or click it on the map."),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  };

  const message = error?.message || notice;
  const tryAgain = () => (error.place.q === place.q ? retry() : pick(error.place));
  return (
    <>
      <Sky scene={scene} moving={moving} />
      <header>
        <p className="brand">Pritiyar Weather</p>
        <Search saved={saved} onPick={pick} />
        <button className="locate" onClick={useMyLocation}><Icon name="locate" /><span>{t("My location")}</span></button>
        <button className="unit" onClick={() => setImperial((v) => !v)} aria-label={imperial ? t("Switch to Celsius") : t("Switch to Fahrenheit")}>
          <span className={imperial ? "" : "on"}>°C</span><span className={imperial ? "on" : ""}>°F</span>
        </button>
        <button className="unit lang" onClick={switchLanguage} lang={lang === "hi" ? "en" : "hi"} aria-label={lang === "hi" ? "Switch to English" : "हिंदी में देखें"}>
          <span className={lang === "hi" ? "" : "on"}>EN</span><span className={lang === "hi" ? "on" : ""}>हिं</span>
        </button>
      </header>
      {loading && data && <div className="progress" role="status" aria-label={t("Loading weather")} />}
      {message && (
        <div className="toast" role={error ? "alert" : "status"}>
          <p>{t(message)}</p>
          {error && !error.final && <button onClick={tryAgain}>{t("Try again")}</button>}
          <button onClick={() => { clearError(); setNotice(""); }}>{t("Close")}</button>
        </div>
      )}
      <main aria-busy={loading}>
        {data ? (
          <Dashboard
            {...{ data, hours, hour, index, units, select, saved, setSaved, pick }}
            pending={place.q !== data.q && loading && place.lat !== undefined ? place : null}
          />
        ) : (
          !error && <Skeleton />
        )}
        {data && (
          <ErrorBoundary message="The weather stories could not be shown.">
            <News country={data.location.country} region={data.location.region} />
          </ErrorBoundary>
        )}
      </main>
      <footer>
        <p>
          {t("Weather data by")} <a href="https://www.weatherapi.com/" target="_blank" rel="noreferrer">WeatherAPI.com</a>.
          {t("Created by")} <a href="https://pk042priyanshu-portfolio.netlify.app/" target="_blank" rel="noreferrer">Priyanshu Katiyar</a>.
        </p>
        <button onClick={() => setMoving((m) => !m)}>{moving ? t("Pause the sky") : t("Animate the sky")}</button>
      </footer>
      {data && (
        <Dock hours={hours} offset={zoneOffset(data.location)} selected={index} onSelect={select} playing={playing} onPlay={play} units={units} />
      )}
    </>
  );
}

function Dashboard({ data, hours, hour, index, units, select, saved, setSaved, pick, pending }) {
  const now = useNow();
  const [sharing, setSharing] = useState(false);
  const { location, current, days, alerts } = data;
  const offset = zoneOffset(location);
  const live = index === 0;
  const epoch = live ? now : hour.time_epoch;
  const area = [location.region, location.country].filter((v) => v && v !== location.name).join(", ");
  const shownArea = areaName(area);
  const localDate = new Date((epoch + offset) * 1000);
  const day = days.find((d) => d.date === localDate.toISOString().slice(0, 10)) ?? days[0];
  const when = live ? t("Now") : `${dayText(hour.time_epoch, offset)} ${hourText(hour.time_epoch, offset)}`;
  const isSaved = saved.some((p) => p.q === data.q);
  const toggleSaved = () =>
    setSaved((list) => (isSaved ? list.filter((p) => p.q !== data.q) : [{ q: data.q, name: location.name, area }, ...list].slice(0, 8)));

  return (
    <>
      <section className="hero">
        <div className="place">
          <h1>{placeName(location.name)}</h1>
          <button className="round" aria-pressed={isSaved} aria-label={isSaved ? t("Remove from saved cities") : t("Save this city")} onClick={toggleSaved}>
            <Icon name="star" filled={isSaved} />
          </button>
          <button className="share" onClick={() => setSharing(true)} aria-haspopup="dialog"><Icon name="share" />{t("Share")}</button>
        </div>
        {sharing && (
          <Suspense fallback={null}>
            <ShareDialog data={data} area={shownArea} offset={offset} units={units} onClose={() => setSharing(false)} />
          </Suspense>
        )}
        <p>{shownArea}</p>
        <p className="temp">{units.temp(hour.temp_c)}</p>
        <p className="condition"><WeatherIcon condition={hour.condition} day={hour.is_day === 1} size={36} />{conditionText(hour.condition, hour.is_day === 1)}</p>
        <p>{t("Feels like {feels}. High {high}, low {low}.", { feels: units.temp(hour.feelslike_c), high: units.temp(day.maxtemp_c), low: units.temp(day.mintemp_c) })}</p>
        <p>{live ? outlook(hours, offset) : t("Forecast for {date}, {time}.", { date: dateText(epoch, offset), time: hourText(epoch, offset) })}</p>
        <p className="clock">
          {live ? t("{date}, {time}. Updated {ago}.", { date: dateText(now, offset), time: clockText(now, offset), ago: ago(now - current.last_updated_epoch) }) : t("Press Now to return to live weather.")}
        </p>
      </section>
      <Alerts alerts={alerts} />
      <Hourly hours={hours} offset={offset} selected={index} onSelect={select} units={units} />
      <div className="columns">
        <div className="column">
          <section className="panel map-panel">
            <h2>{t("Weather map")} <span>{when}</span></h2>
            <ErrorBoundary message="The map could not load.">
              <Suspense fallback={<div className="map" />}>
                <WeatherMap location={location} epoch={hour.time_epoch} hoursAhead={index} temp={units.temp(hour.temp_c)} pending={pending} onPick={pick} />
              </Suspense>
            </ErrorBoundary>
          </section>
          <Conditions hour={hour} when={when} units={units} />
          <SunMoon astro={day.astro} localMinutes={localDate.getUTCHours() * 60 + localDate.getUTCMinutes()} />
        </div>
        <div className="column">
          <Days key={data.q} days={days} units={units} />
          <AirQuality air={hour.air_quality} when={when} />
        </div>
      </div>
    </>
  );
}

const Skeleton = () => (
  <div className="skeleton" role="status" aria-label={t("Loading the weather")}>
    <span style={{ width: "14rem", height: "2.75rem" }} />
    <span style={{ width: "18rem", height: "9rem" }} />
    <span style={{ width: "11rem", height: "1.75rem" }} />
    <span className="wide" />
  </div>
);
