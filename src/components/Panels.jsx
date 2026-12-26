import { useEffect, useRef, useState } from "react";
import { AIR, uvName, wetChance } from "../lib/forecast.js";
import { dayText, hourText, readClock, skyTime, windFrom } from "../lib/format.js";
import { conditionText, t } from "../lib/i18n.js";
import { Icon, WeatherIcon } from "./Icons.jsx";

export function Hourly({ hours, offset, selected, onSelect, units }) {
  const list = useRef(null);
  useEffect(() => {
    const item = list.current.children[selected];
    const left = item.offsetLeft - list.current.clientWidth / 2 + item.clientWidth / 2;
    list.current.scrollTo({ left, behavior: "smooth" });
  }, [selected]);
  return (
    <section className="panel hourly" aria-label={t("Hourly forecast")}>
      <ol ref={list}>
        {hours.map((h, i) => {
          const time = i === 0 ? t("Now") : hourText(h.time_epoch, offset, true);
          const newDay = i > 0 && dayText(h.time_epoch, offset) !== dayText(hours[i - 1].time_epoch, offset);
          return (
            <li key={h.time_epoch} className={newDay ? "new-day" : undefined}>
              <button aria-pressed={i === selected} onClick={() => onSelect(i)}>
                <span className="hour">{newDay ? dayText(h.time_epoch, offset) : time}</span>
                <WeatherIcon condition={h.condition} day={h.is_day === 1} label />
                <strong>{units.temp(h.temp_c)}</strong>
                <span className="rain">{wetChance(h) >= 10 ? `${wetChance(h)}%` : "\u00a0"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Days({ days, units }) {
  const [open, setOpen] = useState(null);
  const low = Math.min(...days.map((d) => d.mintemp_c));
  const span = Math.max(...days.map((d) => d.maxtemp_c)) - low || 1;
  return (
    <section className="panel days">
      <h2>{t("Next {n} days", { n: days.length })}</h2>
      <ol>
        {days.map((d, i) => {
          const noon = Date.parse(`${d.date}T12:00:00Z`) / 1000;
          const isOpen = open === d.date;
          return (
            <li key={d.date}>
              <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : d.date)}>
                <span className="day">{i === 0 ? t("Today") : dayText(noon, 0)}{i > 6 && <small> {Number(d.date.slice(8))}</small>}</span>
                <WeatherIcon condition={d.condition} size={30} label />
                <span className="rain">{Math.max(d.daily_chance_of_rain, d.daily_chance_of_snow)}%</span>
                <span className="low">{units.temp(d.mintemp_c)}</span>
                <span className="bar" aria-hidden="true">
                  <span style={{ left: `${((d.mintemp_c - low) / span) * 100}%`, right: `${(1 - (d.maxtemp_c - low) / span) * 100}%` }} />
                </span>
                <strong>{units.temp(d.maxtemp_c)}</strong>
                <Icon name="chevron" />
              </button>
              {isOpen && (
                <dl>
                  <div className="full"><dt>{t("Conditions")}</dt><dd>{conditionText(d.condition)}</dd></div>
                  <div><dt>{t("Rain")}</dt><dd>{units.rain(d.totalprecip_mm)}</dd></div>
                  <div><dt>{t("Peak UV")}</dt><dd>{Math.round(d.uv)}, {t(uvName(Math.round(d.uv))).toLowerCase()}</dd></div>
                  <div><dt>{t("Strongest wind")}</dt><dd>{units.speed(d.maxwind_kph)}</dd></div>
                  <div><dt>{t("Humidity")}</dt><dd>{d.avghumidity}%</dd></div>
                  <div><dt>{t("Sunrise")}</dt><dd>{skyTime(d.astro.sunrise)}</dd></div>
                  <div><dt>{t("Sunset")}</dt><dd>{skyTime(d.astro.sunset)}</dd></div>
                </dl>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const Scale = ({ value, className = "" }) => (
  <span className={`scale ${className}`} aria-hidden="true">
    <span style={{ left: `${Math.min(100, Math.max(0, value * 100))}%` }} />
  </span>
);

// Short forms for the small compass.
const COMPASS = { उत्तर: "उ", पूर्व: "पू", दक्षिण: "द", पश्चिम: "प" };

export function Conditions({ hour, when, units }) {
  const uv = Math.round(hour.uv);
  return (
    <section className="panel conditions">
      <h2>{t("Conditions")} <span>{when}</span></h2>
      <div className="readings">
        <div className="wind">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" />
            {[...Array(24)].map((_, i) => <path key={i} d={`M50 ${i % 6 ? 7 : 5}V${i % 6 ? 10 : 13}`} transform={`rotate(${i * 15} 50 50)`} />)}
            {[["N", 50, 26], ["E", 80, 54], ["S", 50, 82], ["W", 20, 54]].map(([side, x, y]) => <text key={side} x={x} y={y}>{COMPASS[t(side)] ?? side}</text>)}
            {/* The arrow points the way the wind is blowing. */}
            <g className="needle" style={{ transform: `rotate(${hour.wind_degree + 180}deg)` }}><path d="M50 12l5.5 13h-11zM50 25v14M50 61v20" /></g>
          </svg>
          <dl><dt>{t("Wind")}</dt><dd>{units.speed(hour.wind_kph)}</dd><dd className="note">{t("From {direction}, gusts {speed}", { direction: windFrom(hour.wind_dir), speed: units.speed(hour.gust_kph) })}</dd></dl>
        </div>
        <dl><dt>{t("Feels like")}</dt><dd>{units.temp(hour.feelslike_c)}</dd><dd className="note">{t("Actual {temp}", { temp: units.temp(hour.temp_c) })}</dd></dl>
        <dl><dt>{t("UV index")}</dt><dd>{uv}, {t(uvName(uv)).toLowerCase()}</dd><dd><Scale value={uv / 11} className="uv" /></dd></dl>
        <dl><dt>{t("Humidity")}</dt><dd>{hour.humidity}%</dd><dd className="note">{t("Dew point {temp}", { temp: units.temp(hour.dewpoint_c) })}</dd></dl>
        <dl><dt>{t("Rain")}</dt><dd>{units.rain(hour.precip_mm)}</dd><dd className="note">{t("{n}% chance", { n: wetChance(hour) })}</dd></dl>
        <dl><dt>{t("Visibility")}</dt><dd>{units.distance(hour.vis_km)}</dd><dd className="note">{t("{n}% cloud", { n: hour.cloud })}</dd></dl>
        <dl><dt>{t("Pressure")}</dt><dd>{units.pressure(hour.pressure_mb)}</dd><dd className="note">{t("At sea level")}</dd></dl>
      </div>
    </section>
  );
}

const POLLUTANTS = [
  ["pm2_5", "PM2.5"], ["pm10", "PM10"], ["o3", "Ozone"], ["no2", "Nitrogen dioxide"], ["so2", "Sulphur dioxide"], ["co", "Carbon monoxide"],
];
export function AirQuality({ air, when }) {
  const band = AIR[air?.["us-epa-index"] - 1];
  if (!band) return null;
  return (
    <section className="panel air">
      <h2>{t("Air quality")} <span>{when}</span></h2>
      <p className="band"><i style={{ background: band.colour }} />{t(band.name)}</p>
      <div className="bands" aria-hidden="true">
        {AIR.map((b) => <span key={b.name} style={{ background: b.colour, opacity: b === band ? 1 : 0.28 }} />)}
      </div>
      <dl>
        {POLLUTANTS.filter(([key]) => air[key] !== undefined).map(([key, name]) => (
          <div key={key}><dt>{t(name)}</dt><dd>{Math.round(air[key])}</dd></div>
        ))}
      </dl>
      <p className="hint">{t("US EPA scale. Amounts in µg/m³.")}</p>
    </section>
  );
}

export function SunMoon({ astro, localMinutes }) {
  const [rise, set] = [readClock(astro.sunrise), readClock(astro.sunset)];
  const known = rise !== null && set !== null && set > rise;
  const along = known ? (localMinutes - rise) / (set - rise) : -1;
  const up = along >= 0 && along <= 1;
  const angle = Math.PI * (1 - along);
  const length = known ? set - rise : 0;
  return (
    <section className="panel sun">
      <h2>{t("Sun and moon")}</h2>
      <div className="sun-body">
      <svg viewBox="0 0 200 104" aria-hidden="true">
        <path d="M10 96A90 86 0 0 1 190 96" className="arc" pathLength="100" />
        {up && <path d="M10 96A90 86 0 0 1 190 96" className="arc done" pathLength="100" strokeDasharray={`${along * 100} 200`} />}
        <path d="M0 96H200" className="ground" />
        {up && <circle cx={100 + 90 * Math.cos(angle)} cy={96 - 86 * Math.sin(angle)} r="7" />}
      </svg>
      <dl>
        <div><dt>{t("Sunrise")}</dt><dd>{skyTime(astro.sunrise)}</dd></div>
        <div><dt>{t("Sunset")}</dt><dd>{skyTime(astro.sunset)}</dd></div>
        {known && <div><dt>{t("Daylight")}</dt><dd>{t("{h} h {m} min", { h: Math.floor(length / 60), m: length % 60 })}</dd></div>}
        <div><dt>{t("Moon")}</dt><dd>{t("{phase}, {n}% lit", { phase: t(astro.moon_phase), n: astro.moon_illumination })}</dd></div>
        <div><dt>{t("Moonrise")}</dt><dd>{skyTime(astro.moonrise)}</dd></div>
        <div><dt>{t("Moonset")}</dt><dd>{skyTime(astro.moonset)}</dd></div>
      </dl>
      </div>
    </section>
  );
}

export function Alerts({ alerts }) {
  const unique = [...new Map(alerts.map((a) => [a.headline || a.event, a])).values()].slice(0, 4);
  return unique.map((a) => (
    <details className="panel alert" key={a.headline || a.event}>
      <summary><Icon name="alert" />{a.headline || a.event}</summary>
      <p>{a.desc}</p>
      {a.instruction && <p>{a.instruction}</p>}
    </details>
  ));
}
