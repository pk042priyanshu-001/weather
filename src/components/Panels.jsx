import { useEffect, useRef, useState } from "react";
import { AIR, uvName, wetChance } from "../lib/forecast.js";
import { dayText, hourText } from "../lib/format.js";
import { Icon, WeatherIcon } from "./Icons.jsx";

export function Hourly({ hours, offset, selected, onSelect, units }) {
  const list = useRef(null);
  useEffect(() => {
    const item = list.current.children[selected];
    const left = item.offsetLeft - list.current.clientWidth / 2 + item.clientWidth / 2;
    list.current.scrollTo({ left, behavior: "smooth" });
  }, [selected]);
  return (
    <section className="panel hourly" aria-label="Hourly forecast">
      <ol ref={list}>
        {hours.map((h, i) => {
          const time = i === 0 ? "Now" : hourText(h.time_epoch, offset);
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
      <h2>Next {days.length} days</h2>
      <ol>
        {days.map((d, i) => {
          const noon = Date.parse(`${d.date}T12:00:00Z`) / 1000;
          const isOpen = open === d.date;
          return (
            <li key={d.date}>
              <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : d.date)}>
                <span className="day">{i === 0 ? "Today" : dayText(noon, 0)}{i > 6 && <small> {Number(d.date.slice(8))}</small>}</span>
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
                  <div className="full"><dt>Conditions</dt><dd>{d.condition.text}</dd></div>
                  <div><dt>Rain</dt><dd>{units.rain(d.totalprecip_mm)}</dd></div>
                  <div><dt>Peak UV</dt><dd>{Math.round(d.uv)}, {uvName(Math.round(d.uv)).toLowerCase()}</dd></div>
                  <div><dt>Strongest wind</dt><dd>{units.speed(d.maxwind_kph)}</dd></div>
                  <div><dt>Humidity</dt><dd>{d.avghumidity}%</dd></div>
                  <div><dt>Sunrise</dt><dd>{d.astro.sunrise.replace(/^0/, "")}</dd></div>
                  <div><dt>Sunset</dt><dd>{d.astro.sunset.replace(/^0/, "")}</dd></div>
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

export function Conditions({ hour, when, units }) {
  const uv = Math.round(hour.uv);
  return (
    <section className="panel conditions">
      <h2>Conditions <span>{when}</span></h2>
      <div className="readings">
        <div className="wind">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" />
            {[...Array(24)].map((_, i) => <path key={i} d={`M50 ${i % 6 ? 7 : 5}V${i % 6 ? 10 : 13}`} transform={`rotate(${i * 15} 50 50)`} />)}
            <text x="50" y="26">N</text><text x="80" y="54">E</text><text x="50" y="82">S</text><text x="20" y="54">W</text>
            {/* The arrow points the way the wind is blowing. */}
            <g className="needle" style={{ transform: `rotate(${hour.wind_degree + 180}deg)` }}><path d="M50 12l5.5 13h-11zM50 25v14M50 61v20" /></g>
          </svg>
          <dl><dt>Wind</dt><dd>{units.speed(hour.wind_kph)}</dd><dd className="note">From {hour.wind_dir}, gusts {units.speed(hour.gust_kph)}</dd></dl>
        </div>
        <dl><dt>Feels like</dt><dd>{units.temp(hour.feelslike_c)}</dd><dd className="note">Actual {units.temp(hour.temp_c)}</dd></dl>
        <dl><dt>UV index</dt><dd>{uv}, {uvName(uv).toLowerCase()}</dd><dd><Scale value={uv / 11} className="uv" /></dd></dl>
        <dl><dt>Humidity</dt><dd>{hour.humidity}%</dd><dd className="note">Dew point {units.temp(hour.dewpoint_c)}</dd></dl>
        <dl><dt>Rain</dt><dd>{units.rain(hour.precip_mm)}</dd><dd className="note">{wetChance(hour)}% chance</dd></dl>
        <dl><dt>Visibility</dt><dd>{units.distance(hour.vis_km)}</dd><dd className="note">{hour.cloud}% cloud</dd></dl>
        <dl><dt>Pressure</dt><dd>{units.pressure(hour.pressure_mb)}</dd><dd className="note">At sea level</dd></dl>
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
      <h2>Air quality <span>{when}</span></h2>
      <p className="band"><i style={{ background: band.colour }} />{band.name}</p>
      <div className="bands" aria-hidden="true">
        {AIR.map((b) => <span key={b.name} style={{ background: b.colour, opacity: b === band ? 1 : 0.28 }} />)}
      </div>
      <dl>
        {POLLUTANTS.filter(([key]) => air[key] !== undefined).map(([key, name]) => (
          <div key={key}><dt>{name}</dt><dd>{Math.round(air[key])}</dd></div>
        ))}
      </dl>
      <p className="hint">US EPA scale. Amounts in µg/m³.</p>
    </section>
  );
}

const minutes = (text) => {
  const m = /(\d+):(\d+) (AM|PM)/.exec(text ?? "");
  return m ? (m[1] % 12) * 60 + Number(m[2]) + (m[3] === "PM" ? 720 : 0) : null;
};
export function SunMoon({ astro, localMinutes }) {
  const [rise, set] = [minutes(astro.sunrise), minutes(astro.sunset)];
  const known = rise !== null && set !== null && set > rise;
  const t = known ? (localMinutes - rise) / (set - rise) : -1;
  const up = t >= 0 && t <= 1;
  const angle = Math.PI * (1 - t);
  const length = known ? set - rise : 0;
  const tidy = (text) => text.replace(/^0/, "");
  return (
    <section className="panel sun">
      <h2>Sun and moon</h2>
      <div className="sun-body">
      <svg viewBox="0 0 200 104" aria-hidden="true">
        <path d="M10 96A90 86 0 0 1 190 96" className="arc" pathLength="100" />
        {up && <path d="M10 96A90 86 0 0 1 190 96" className="arc done" pathLength="100" strokeDasharray={`${t * 100} 200`} />}
        <path d="M0 96H200" className="ground" />
        {up && <circle cx={100 + 90 * Math.cos(angle)} cy={96 - 86 * Math.sin(angle)} r="7" />}
      </svg>
      <dl>
        <div><dt>Sunrise</dt><dd>{tidy(astro.sunrise)}</dd></div>
        <div><dt>Sunset</dt><dd>{tidy(astro.sunset)}</dd></div>
        {known && <div><dt>Daylight</dt><dd>{Math.floor(length / 60)} h {length % 60} min</dd></div>}
        <div><dt>Moon</dt><dd>{astro.moon_phase}, {astro.moon_illumination}% lit</dd></div>
        <div><dt>Moonrise</dt><dd>{tidy(astro.moonrise)}</dd></div>
        <div><dt>Moonset</dt><dd>{tidy(astro.moonset)}</dd></div>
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
