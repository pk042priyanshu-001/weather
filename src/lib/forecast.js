import { dayText, hourText } from "./format.js";

export const TIMELINE_HOURS = 72;

// Hours from now on. The first one carries the live reading.
export function timeline({ location, current, days }) {
  const start = Math.floor(location.localtime_epoch / 3600) * 3600;
  // Zones on a half hour (India) have hours starting at :30 UTC.
  const hours = days.flatMap((d) => d.hours).filter((h) => h.time_epoch > location.localtime_epoch - 3600);
  if (!hours.length) return [{ ...current, time_epoch: start }];
  return [{ ...hours[0], ...current, time_epoch: hours[0].time_epoch, live: true }, ...hours.slice(1, TIMELINE_HOURS)];
}

const wetChance = (h) => Math.max(h.chance_of_rain ?? 0, h.chance_of_snow ?? 0);
const isWet = (h) => wetChance(h) >= 50;
export { wetChance };

export function outlook(hours, offset) {
  const next = hours.slice(0, 48);
  const falling = (h) => ((h.chance_of_snow ?? 0) > (h.chance_of_rain ?? 0) ? "Snow" : "Rain");
  const first = next.findIndex(isWet);
  if (first === -1) return `No rain expected in the next ${next.length} hours.`;
  const kind = falling(next[first]);
  const when = (h) => {
    const today = dayText(next[0].time_epoch, offset);
    const day = dayText(h.time_epoch, offset);
    return `${hourText(h.time_epoch, offset)}${day === today ? "" : ` on ${dayText(h.time_epoch, offset, "long")}`}`;
  };
  if (first > 0) return `${kind} likely from ${when(next[first])}.`;
  const dry = next.findIndex((h) => !isWet(h));
  return dry === -1 ? `${kind} likely for the next ${next.length} hours.` : `${kind} likely until ${when(next[dry])}.`;
}

export const AIR = [
  { name: "Good", colour: "#6fd08c" },
  { name: "Moderate", colour: "#f2d04e" },
  { name: "Unhealthy for sensitive groups", colour: "#f7a14a" },
  { name: "Unhealthy", colour: "#f2705f" },
  { name: "Very unhealthy", colour: "#c98be0" },
  { name: "Hazardous", colour: "#d9798f" },
];
export const uvName = (uv) => (uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme");
