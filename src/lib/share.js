import { AIR, uvName } from "./forecast.js";
import { skyTime, windFrom } from "./format.js";
import { conditionText, language, placeName, t } from "./i18n.js";

// Coordinates may be where the visitor is standing. Share the centre of the
// named place instead, never their own position.
export function shareLink({ q, location }, origin) {
  const place = q.startsWith("id:") ? q : `${location.lat.toFixed(2)},${location.lon.toFixed(2)}`;
  return `${origin}/?place=${place}${language() === "hi" ? "&lang=hi" : ""}`;
}

export function shareText({ location, current, days }, units) {
  const today = days[0];
  return t("{name} now: {temp}, {condition}. Today's high {high}, low {low}. See the live sky and forecast:", {
    name: placeName(location.name),
    temp: units.temp(current.temp_c),
    condition: conditionText(current.condition, current.is_day === 1).toLowerCase(),
    high: units.temp(today.maxtemp_c),
    low: units.temp(today.mintemp_c),
  });
}

// Everything the card lists, as [name, value, note].
export function cardFacts({ current: c, days }, units) {
  const today = days[0];
  const air = c.air_quality;
  const band = AIR[air?.["us-epa-index"] - 1]?.name.replace(" for sensitive groups", " for some");
  const uv = Math.round(today.uv);
  return [
    band && [t("Air quality"), t(band), `PM2.5 ${Math.round(air.pm2_5)}, PM10 ${Math.round(air.pm10)}`],
    [t("Wind"), units.speed(c.wind_kph), t("From {direction}, gusts {speed}", { direction: windFrom(c.wind_dir), speed: units.speed(c.gust_kph) })],
    [t("Humidity"), `${c.humidity}%`, t("Dew point {temp}", { temp: units.temp(c.dewpoint_c) })],
    [
      t("Rain today"),
      t("{n}% chance", { n: Math.max(today.daily_chance_of_rain, today.daily_chance_of_snow) }),
      t("{amount} expected", { amount: units.rain(today.totalprecip_mm) }),
    ],
    [t("UV today"), `${uv}, ${t(uvName(uv)).toLowerCase()}`, t("Highest of the day")],
    [t("Visibility"), units.distance(c.vis_km), t("Cloud cover {n}%", { n: c.cloud })],
    [t("Pressure"), units.pressure(c.pressure_mb), t("At sea level")],
    [t("Sunrise"), skyTime(today.astro.sunrise), t("Sunset {time}", { time: skyTime(today.astro.sunset) })],
    [t("Moon"), t(today.astro.moon_phase), t("{n}% lit", { n: today.astro.moon_illumination })],
  ].filter(Boolean);
}
