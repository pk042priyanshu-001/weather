const inZone = (epoch, offset, locale, options) =>
  new Date((epoch + offset) * 1000).toLocaleString(locale, { timeZone: "UTC", ...options });

export const hourText = (epoch, offset) => inZone(epoch, offset, "en-US", { hour: "numeric" });
export const clockText = (epoch, offset) => inZone(epoch, offset, "en-US", { hour: "numeric", minute: "2-digit" });
export const dayText = (epoch, offset, weekday = "short") => inZone(epoch, offset, "en-GB", { weekday });
export const dateText = (epoch, offset) =>
  inZone(epoch, offset, "en-GB", { weekday: "long", day: "numeric", month: "long" });

// Seconds between a city's clock and UTC, to the nearest quarter hour.
export const zoneOffset = ({ localtime, localtime_epoch }) => {
  const [date, time] = localtime.split(" ");
  const local = Date.parse(`${date}T${time.padStart(5, "0")}:00Z`) / 1000;
  return Math.round((local - localtime_epoch) / 900) * 900;
};

export const makeUnits = (imperial) => ({
  temp: (c) => `${Math.round(imperial ? c * 1.8 + 32 : c)}°`,
  speed: (kph) => (imperial ? `${Math.round(kph * 0.6214)} mph` : `${Math.round(kph)} km/h`),
  distance: (km) => (imperial ? `${+(km * 0.6214).toFixed(1)} mi` : `${+km.toFixed(1)} km`),
  rain: (mm) => (imperial ? `${(mm / 25.4).toFixed(2)} in` : `${+mm.toFixed(1)} mm`),
  pressure: (mb) => (imperial ? `${(mb * 0.02953).toFixed(2)} inHg` : `${Math.round(mb)} hPa`),
});

export const ago = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hour${hours === 1 ? "" : "s"} ago`;
};
