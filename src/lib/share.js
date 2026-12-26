import { AIR, uvName } from "./forecast.js";

const tidyTime = (text) => text.replace(/^0/, "");

// Coordinates may be where the visitor is standing. Share the centre of the
// named place instead, never their own position.
export function shareLink({ q, location }, origin) {
  const place = q.startsWith("id:") ? q : `${location.lat.toFixed(2)},${location.lon.toFixed(2)}`;
  return `${origin}/?place=${place}`;
}

export function shareText({ location, current, days }, units) {
  const today = days[0];
  return `${location.name} now: ${units.temp(current.temp_c)}, ${current.condition.text.toLowerCase()}. ` +
    `Today's high ${units.temp(today.maxtemp_c)}, low ${units.temp(today.mintemp_c)}. See the live sky and forecast:`;
}

// Everything the card lists, as [name, value, note].
export function cardFacts({ current: c, days }, units) {
  const today = days[0];
  const air = c.air_quality;
  const band = AIR[air?.["us-epa-index"] - 1]?.name.replace(" for sensitive groups", " for some");
  const uv = Math.round(today.uv);
  return [
    band && ["Air quality", band, `PM2.5 ${Math.round(air.pm2_5)}, PM10 ${Math.round(air.pm10)}`],
    ["Wind", units.speed(c.wind_kph), `From ${c.wind_dir}, gusts ${units.speed(c.gust_kph)}`],
    ["Humidity", `${c.humidity}%`, `Dew point ${units.temp(c.dewpoint_c)}`],
    ["Rain today", `${Math.max(today.daily_chance_of_rain, today.daily_chance_of_snow)}% chance`, `${units.rain(today.totalprecip_mm)} expected`],
    ["UV today", `${uv}, ${uvName(uv).toLowerCase()}`, "Highest of the day"],
    ["Visibility", units.distance(c.vis_km), `Cloud cover ${c.cloud}%`],
    ["Pressure", units.pressure(c.pressure_mb), "At sea level"],
    ["Sunrise", tidyTime(today.astro.sunrise), `Sunset ${tidyTime(today.astro.sunset)}`],
    ["Moon", today.astro.moon_phase, `${today.astro.moon_illumination}% lit`],
  ].filter(Boolean);
}
