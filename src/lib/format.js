import { language, t } from "./i18n.js";

const inZone = (epoch, offset, locale, options) =>
  new Date((epoch + offset) * 1000).toLocaleString(locale, { timeZone: "UTC", ...options });

// Hindi says the part of the day where English says AM or PM.
const partOfDay = (hour) => (hour < 4 || hour >= 20 ? "रात" : hour < 12 ? "सुबह" : hour < 16 ? "दोपहर" : "शाम");
const hindiTime = (hour, minute) => `${partOfDay(hour)} ${hour % 12 || 12}${minute === undefined ? "" : `:${String(minute).padStart(2, "0")}`}`;
const hourOf = (epoch, offset) => new Date((epoch + offset) * 1000).getUTCHours();
const locale = () => (language() === "hi" ? "hi-IN" : "en-GB");

export const hourText = (epoch, offset, short = false) =>
  language() === "hi"
    ? `${hindiTime(hourOf(epoch, offset))}${short ? "" : " बजे"}`
    : inZone(epoch, offset, "en-US", { hour: "numeric" });
export const clockText = (epoch, offset) =>
  language() === "hi"
    ? hindiTime(hourOf(epoch, offset), new Date((epoch + offset) * 1000).getUTCMinutes())
    : inZone(epoch, offset, "en-US", { hour: "numeric", minute: "2-digit" });
export const dayText = (epoch, offset, weekday = "short") => inZone(epoch, offset, locale(), { weekday });
export const dateText = (epoch, offset) =>
  inZone(epoch, offset, locale(), { weekday: "long", day: "numeric", month: "long" });
export const longDate = (date) => new Date(date).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });

// Sunrise and similar times arrive as "07:11 AM", or as words such as "No moonrise".
export const readClock = (text) => {
  const m = /(\d+):(\d+) (AM|PM)/.exec(text ?? "");
  return m ? (m[1] % 12) * 60 + Number(m[2]) + (m[3] === "PM" ? 720 : 0) : null;
};
export const skyTime = (text) => {
  const at = readClock(text);
  if (at === null) return t(text ?? "");
  return language() === "hi" ? hindiTime(Math.floor(at / 60), at % 60) : text.replace(/^0/, "");
};

// Seconds between a city's clock and UTC, to the nearest quarter hour.
export const zoneOffset = ({ localtime, localtime_epoch }) => {
  const [date, time] = localtime.split(" ");
  const local = Date.parse(`${date}T${time.padStart(5, "0")}:00Z`) / 1000;
  return Math.round((local - localtime_epoch) / 900) * 900;
};

export const makeUnits = (imperial) => ({
  temp: (c) => `${Math.round(imperial ? c * 1.8 + 32 : c)}°`,
  speed: (kph) => (imperial ? `${Math.round(kph * 0.6214)} ${t("mph")}` : `${Math.round(kph)} ${t("km/h")}`),
  distance: (km) => (imperial ? `${+(km * 0.6214).toFixed(1)} ${t("mi")}` : `${+km.toFixed(1)} ${t("km")}`),
  rain: (mm) => (imperial ? `${(mm / 25.4).toFixed(2)} ${t("in")}` : `${+mm.toFixed(1)} ${t("mm")}`),
  pressure: (mb) => (imperial ? `${(mb * 0.02953).toFixed(2)} inHg` : `${Math.round(mb)} hPa`),
});

// Hindi uses the eight main directions: SSE is said as SE.
export const windFrom = (dir) => (language() === "hi" ? t(dir.slice(-2)) : dir);

export const ago = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return t("just now");
  if (minutes < 60) return t("{n} min ago", { n: minutes });
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? t("{n} hour ago", { n: 1 }) : t("{n} hours ago", { n: hours });
};
