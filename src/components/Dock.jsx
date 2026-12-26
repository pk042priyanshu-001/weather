import { useMemo } from "react";
import { dayText, hourText } from "../lib/format.js";
import { wetChance } from "../lib/forecast.js";
import { conditionText, t } from "../lib/i18n.js";
import { Icon } from "./Icons.jsx";

// The one time control. It moves the sky, every reading and the map.
export default function Dock({ hours, offset, selected, onSelect, playing, onPlay, units }) {
  const last = hours.length - 1;
  const hour = hours[selected];
  const when = selected === 0 ? t("Now") : `${dayText(hour.time_epoch, offset)} ${hourText(hour.time_epoch, offset)}`;

  const { line, area, wet, days } = useMemo(() => {
    const temps = hours.map((h) => h.temp_c);
    const [low, high] = [Math.min(...temps), Math.max(...temps)];
    const y = (t) => 34 - ((t - low) / Math.max(high - low, 1)) * 28;
    const points = temps.map((t, i) => `${i} ${y(t).toFixed(1)}`).join("L");
    return {
      line: `M${points}`,
      area: `M0 48L${points}L${last} 48Z`,
      wet: hours.map((h, i) => [i, wetChance(h)]).filter(([, chance]) => chance >= 20),
      days: hours.flatMap((h, i) => (i > 2 && i < last - 3 && dayText(h.time_epoch, offset) !== dayText(hours[i - 1].time_epoch, offset) ? [i] : [])),
    };
  }, [hours, last, offset]);
  const at = (i) => `${(i / Math.max(last, 1)) * 100}%`;

  return (
    <div className="dock" role="group" aria-label={t("Forecast time")}>
      <button className="round" onClick={onPlay} aria-label={playing ? t("Pause forecast") : t("Play forecast")}>
        <Icon name={playing ? "pause" : "play"} />
      </button>
      <p className="dock-now">
        <strong>{when}</strong>
        <span>{units.temp(hour.temp_c)}, {t("{n}% rain", { n: wetChance(hour) })}</span>
      </p>
      <div className="track">
        <div className="track-inner" aria-hidden="true">
          <svg viewBox={`0 0 ${Math.max(last, 1)} 48`} preserveAspectRatio="none">
            <path d={area} className="track-area" />
            {wet.map(([i, chance]) => (
              <rect key={i} x={i - 0.35} width="0.7" y={48 - chance * 0.2} height={chance * 0.2} className="track-rain" />
            ))}
            <path d={line} className="track-line" vectorEffect="non-scaling-stroke" />
          </svg>
          {days.map((i) => (
            <span key={i} className="track-day" style={{ left: at(i) }}>{dayText(hours[i].time_epoch, offset)}</span>
          ))}
          <span className="track-head" style={{ left: at(selected) }} />
        </div>
        <input
          type="range"
          min="0"
          max={last}
          value={selected}
          aria-label={t("Forecast hour")}
          aria-valuetext={`${when}, ${units.temp(hour.temp_c)}, ${conditionText(hour.condition, hour.is_day === 1)}`}
          onChange={(event) => onSelect(Number(event.target.value))}
        />
      </div>
      <button className="dock-reset" onClick={() => onSelect(0)} disabled={selected === 0}>{t("Now")}</button>
    </div>
  );
}
