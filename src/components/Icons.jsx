import { conditionText } from "../lib/i18n.js";

const PATHS = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  locate: <><circle cx="12" cy="12" r="6" /><path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>,
  star: <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" strokeWidth="3" />,
  chevron: <path d="m7 10 5 5 5-5" />,
  share: <><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5" /><path d="M7 11H5.5v9.5h13V11H17" /></>,
  alert: <><path d="M12 4 3 19.5h18z" /><path d="M12 10v4.5M12 17v.2" /></>,
};

export function Icon({ name, filled }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

const STORM = [1087, 1273, 1276, 1279, 1282];
const SNOW = [1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258];
const SLEET = [1069, 1072, 1168, 1171, 1198, 1201, 1204, 1207, 1237, 1249, 1252, 1261, 1264];
const kindOf = (code) => {
  if (code === 1000) return "clear";
  if (code === 1003) return "partly";
  if (code === 1006 || code === 1009) return "cloudy";
  if (STORM.includes(code)) return "storm";
  if (SNOW.includes(code)) return "snow";
  if (SLEET.includes(code)) return "sleet";
  if (code < 1060 || code === 1135 || code === 1147) return "haze";
  return "rain";
};

const CLOUD = "M10.5 24a5.5 5.5 0 0 1-.6-11 7.5 7.5 0 0 1 14.4 1.6A4.8 4.8 0 0 1 24 24z";
const Sun = ({ cx = 16, cy = 16, r = 6 }) => (
  <g stroke="#ffc45c" strokeWidth="2" strokeLinecap="round">
    <circle cx={cx} cy={cy} r={r} fill="#ffc45c" stroke="none" />
    {[...Array(8)].map((_, i) => {
      const [x, y] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      return <path key={i} d={`M${cx + x * (r + 3)} ${cy + y * (r + 3)}L${cx + x * (r + 5)} ${cy + y * (r + 5)}`} />;
    })}
  </g>
);
const Moon = ({ x = 0, y = 0, s = 1 }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M21.5 19.5A9 9 0 0 1 12.6 7.2a9 9 0 1 0 8.9 12.3z" fill="#e9e4cf" />
);
const drops = (colour) => (
  <path d="M12 26.5l-1.2 3M17 26.5l-1.2 3M22 26.5l-1.2 3" stroke={colour} strokeWidth="2" strokeLinecap="round" />
);
const flakes = (
  <g fill="#fff"><circle cx="11.5" cy="28" r="1.4" /><circle cx="16.5" cy="29.5" r="1.4" /><circle cx="21.5" cy="28" r="1.4" /></g>
);

export function WeatherIcon({ condition, day = true, size = 32, label = false }) {
  const kind = kindOf(condition.code);
  const name = label ? { role: "img", "aria-label": conditionText(condition, day) } : { "aria-hidden": true };
  const body = day ? <Sun cx={21} cy={10} r={4.5} /> : <Moon x={9} y={-3} s={0.72} />;
  return (
    <svg className="weather-icon" viewBox="0 0 32 32" width={size} height={size} fill="none" {...name}>
      {kind === "clear" && (day ? <Sun /> : <Moon />)}
      {kind === "partly" && <>{body}<path d={CLOUD} fill="#fff" transform="translate(-1 2) scale(.95)" /></>}
      {kind === "cloudy" && <><path d={CLOUD} fill="#92a3b8" transform="translate(5 -3) scale(.85)" /><path d={CLOUD} fill="#e6ecf3" transform="translate(-1 2)" /></>}
      {kind === "haze" && (
        <path d="M6 11h14M23 11h3M6 16h4M13 16h13M6 21h11M20 21h6" stroke="#d6cdb8" strokeWidth="2.4" strokeLinecap="round" />
      )}
      {["rain", "sleet", "snow", "storm"].includes(kind) && (
        <path d={CLOUD} fill={kind === "storm" ? "#a9b6c8" : "#e6ecf3"} transform="translate(0 -2)" />
      )}
      {kind === "rain" && drops("#7cc7ff")}
      {kind === "sleet" && <>{drops("#7cc7ff")}<circle cx="19" cy="30" r="1.3" fill="#fff" /><circle cx="14" cy="30" r="1.3" fill="#fff" /></>}
      {kind === "snow" && flakes}
      {kind === "storm" && <path d="m17.5 18.5-4 6h3.4l-1.4 5.5 5-7h-3.6l2.2-4.5z" fill="#ffc45c" />}
    </svg>
  );
}
