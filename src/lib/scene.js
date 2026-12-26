import { skyAt } from "./astro.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Sky colours by the sun's height in degrees.
const STOPS = [
  { at: -14, zenith: "#040813", horizon: "#111d38", lit: "#2a3550", shade: "#0b111f", glow: "#1b2a4a" },
  { at: -6, zenith: "#101a3e", horizon: "#6d4a6b", lit: "#5b5278", shade: "#1a1d38", glow: "#a4506a" },
  { at: 0, zenith: "#233a6e", horizon: "#e58a5c", lit: "#e8a083", shade: "#463f62", glow: "#ff8a4a" },
  { at: 8, zenith: "#28589a", horizon: "#dcae83", lit: "#f3d3b0", shade: "#66708d", glow: "#ffb765" },
  { at: 22, zenith: "#1c5aa3", horizon: "#7fb2da", lit: "#eef3f8", shade: "#73869e", glow: "#ffe0a3" },
].map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === "at" ? v : hex(v)])));

function palette(altitude) {
  const i = STOPS.findIndex((s) => s.at >= altitude);
  if (i === 0) return STOPS[0];
  if (i === -1) return STOPS.at(-1);
  const [a, b] = [STOPS[i - 1], STOPS[i]];
  const t = (altitude - a.at) / (b.at - a.at);
  return Object.fromEntries(["zenith", "horizon", "lit", "shade", "glow"].map((k) => [k, mix(a[k], b[k], t)]));
}

const RAIN = {
  1063: 0.3, 1150: 0.25, 1153: 0.25, 1168: 0.3, 1171: 0.5, 1180: 0.35, 1183: 0.4, 1186: 0.6, 1189: 0.6,
  1192: 0.9, 1195: 0.95, 1198: 0.4, 1201: 0.7, 1204: 0.35, 1207: 0.6, 1240: 0.45, 1243: 0.75, 1246: 1,
  1249: 0.35, 1252: 0.6, 1273: 0.5, 1276: 0.9,
};
const SNOW = {
  1066: 0.3, 1069: 0.25, 1114: 0.8, 1117: 1, 1204: 0.3, 1207: 0.5, 1210: 0.3, 1213: 0.4, 1216: 0.6,
  1219: 0.65, 1222: 0.85, 1225: 1, 1237: 0.4, 1249: 0.3, 1252: 0.5, 1255: 0.45, 1258: 0.8, 1261: 0.35,
  1264: 0.6, 1279: 0.45, 1282: 0.85,
};
const FOG = { 1030: 0.4, 1135: 0.85, 1147: 0.9, 1117: 0.5 };
const DUST = { 1015: 0.6, 1018: 0.7, 1021: 0.9, 1024: 0.9, 1027: 1, 1045: 0.7, 1048: 0.5 };
const SMOKE = { 1012: 0.45, 1033: 0.6, 1036: 0.65, 1039: 0.75, 1042: 0.95 };
const STORM = new Set([1087, 1273, 1276, 1279, 1282]);

export function sceneFor(hour, lat, lon) {
  const { sun, moon, phase } = skyAt(hour.time_epoch, lat, lon);
  const code = hour.condition.code;
  const rain = RAIN[code] ?? 0;
  const snow = SNOW[code] ?? 0;
  const storm = STORM.has(code) ? 1 : 0;
  const cloud = clamp(Math.max(hour.cloud / 100, rain || snow || storm ? 0.75 : 0));
  const dust = DUST[code] ?? 0;
  // Fine particles whiten the air even when the forecast text says "clear".
  const particles = clamp(((hour.air_quality?.pm2_5 ?? 0) - 25) / 160) * 0.8;
  const haze = Math.max(dust, SMOKE[code] ?? 0, particles, clamp((8 - hour.vis_km) / 10) * 0.6);

  const colour = palette(sun.altitude);
  const day = clamp((sun.altitude + 8) / 16);
  const grey = mix(hex("#10151f"), hex("#6d7d8e"), day);
  const dull = clamp((cloud - 0.45) / 0.55) * (0.62 + 0.25 * Math.max(rain, storm));
  const gloom = 1 - 0.38 * Math.max(rain, storm * 0.9) * (0.4 + 0.6 * day);
  const tint = (c, t) => mix(c, grey, t).map((v) => v * gloom);
  const air = mix(hex("#1a2030"), dust ? hex("#b98a58") : hex("#a3a7a6"), day);

  const path = (body) => {
    const p = clamp(body.progress, -2.2, 2.2) * (lat < 0 ? -1 : 1);
    const peak = Math.sin((Math.max(body.peak, 25) * Math.PI) / 180);
    return [p, Math.sin((body.altitude * Math.PI) / 180) / peak];
  };

  return {
    zenith: tint(colour.zenith, dull),
    horizon: tint(mix(colour.horizon, air, haze * 0.6), dull),
    lit: tint(colour.lit, dull * 0.7),
    shade: tint(colour.shade, dull * 0.8),
    glow: colour.glow,
    air: air.map((v) => v * gloom),
    sun: [...path(sun), clamp((sun.altitude + 5) / 5) * (1 - 0.92 * dull) * (1 - 0.35 * haze)],
    moon: [...path(moon), clamp((moon.altitude + 2) / 4) * clamp(-(sun.altitude - 2) / 8) * (1 - 0.8 * dull)],
    phase: [phase],
    cloud: [cloud],
    rain: [rain],
    snow: [snow],
    fog: [FOG[code] ?? 0],
    haze: [haze],
    storm: [storm],
    night: [1 - clamp((sun.altitude + 6) / 9)],
    wind: [clamp(hour.wind_kph / 60, 0.04, 1)],
  };
}
