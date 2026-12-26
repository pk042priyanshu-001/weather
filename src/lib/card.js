import { clockText, dateText } from "./format.js";
import { conditionText, placeName, t } from "./i18n.js";
import { createRenderer } from "./renderer.js";
import { sceneFor } from "./scene.js";
import { cardFacts } from "./share.js";

export const CARD = { width: 1080, height: 1350 };
const EDGE = 72;
const PANEL = 790;
const FONT = '"Hanken Grotesk Variable", "Poppins", system-ui, sans-serif';

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The weather icon could not be drawn"));
    image.src = src;
  });

function drawSky(ctx, scene) {
  const { width, height } = CARD;
  const sky = document.createElement("canvas");
  Object.assign(sky, CARD);
  try {
    const renderer = createRenderer(sky);
    renderer.draw(scene, { time: 24, travel: 3.4, ground: 1 - PANEL / height, wide: true });
    ctx.drawImage(sky, 0, 0);
    renderer.dispose();
  } catch {
    const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;
    const fill = ctx.createLinearGradient(0, 0, 0, PANEL);
    fill.addColorStop(0, css(scene.zenith));
    fill.addColorStop(1, css(scene.horizon));
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
  }
}

// Draws the whole card. `icon` is the weather icon's <svg> element.
export async function drawCard(canvas, { data, area, offset, units, icon, site }) {
  const { width, height } = CARD;
  const { location, current, days } = data;
  Object.assign(canvas, CARD);
  const ctx = canvas.getContext("2d");
  await Promise.all([250, 400, 600].map((w) => document.fonts.load(`${w} 40px ${FONT}`, "A°अ")).concat(document.fonts.load("40px Borel")));
  const svg = icon.cloneNode(true);
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", 192);
  svg.setAttribute("height", 192);
  const picture = await loadImage(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);

  drawSky(ctx, sceneFor({ ...current, time_epoch: location.localtime_epoch }, location.lat, location.lon));
  const shade = ctx.createLinearGradient(0, 0, width, 0);
  shade.addColorStop(0, "rgb(5 11 24 / 0.55)");
  shade.addColorStop(1, "rgb(5 11 24 / 0.15)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, PANEL);
  // Keeps lit windows from showing through the text above the panel.
  const low = ctx.createLinearGradient(0, 540, 0, PANEL);
  low.addColorStop(0, "rgb(5 11 24 / 0)");
  low.addColorStop(0.45, "rgb(5 11 24 / 0.5)");
  low.addColorStop(1, "rgb(5 11 24 / 0.6)");
  ctx.fillStyle = low;
  ctx.fillRect(0, 540, width, PANEL - 540);
  ctx.fillStyle = "#0e182b";
  ctx.fillRect(0, PANEL, width, height - PANEL);

  // Writes one line, shrinking it if it is too long for its space.
  const write = (text, x, y, { size, weight = 400, colour = "#fff", max = width - EDGE * 2, align = "left", family = FONT }) => {
    let fitted = size;
    do ctx.font = `${weight} ${fitted}px ${family}`;
    while (ctx.measureText(text).width > max && (fitted -= 1) > size * 0.55);
    ctx.textAlign = align;
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y, max);
  };
  const soft = "rgb(255 255 255 / 0.82)";

  ctx.shadowColor = "rgb(4 9 20 / 0.55)";
  ctx.shadowBlur = 22;
  write("Pritiyar Weather", EDGE, 112, { size: 42, family: "Borel" });
  write(dateText(location.localtime_epoch, offset), width - EDGE, 98, { size: 30, align: "right", max: 480 });
  write(clockText(location.localtime_epoch, offset), width - EDGE, 138, { size: 30, align: "right", colour: soft });
  write(placeName(location.name), EDGE, 262, { size: 80, weight: 600 });
  if (area) write(area, EDGE, 314, { size: 34, colour: soft });
  write(units.temp(current.temp_c), EDGE - 14, 556, { size: 270, weight: 250 });
  ctx.drawImage(picture, EDGE - 6, 592, 76, 76);
  write(conditionText(current.condition, current.is_day === 1), EDGE + 86, 648, { size: 50, weight: 600, max: width - EDGE * 2 - 86 });
  write(
    t("Feels like {feels}. High {high}, low {low}.", {
      feels: units.temp(current.feelslike_c), high: units.temp(days[0].maxtemp_c), low: units.temp(days[0].mintemp_c),
    }),
    EDGE, 712, { size: 34 },
  );
  ctx.shadowBlur = 0;

  const column = (width - EDGE * 2) / 3;
  cardFacts(data, units).forEach(([name, value, note], i) => {
    const x = EDGE + (i % 3) * column;
    const y = PANEL + 64 + Math.floor(i / 3) * 140;
    write(name, x, y - 7, { size: 26, colour: soft, max: column - 24 });
    write(value, x, y + 42, { size: 38, weight: 600, max: column - 24 });
    write(note, x, y + 78, { size: 25, colour: soft, max: column - 24 });
  });

  ctx.fillStyle = "#ffc45c";
  ctx.fillRect(0, height - 102, width, 102);
  write(site ? t("See it live at {site}", { site }) : t("See it live on Pritiyar Weather"), EDGE, height - 39, { size: 36, weight: 600, colour: "#14203a", max: 660 });
  write(t("Data: WeatherAPI.com"), width - EDGE, height - 40, { size: 24, colour: "#14203a", align: "right", max: 260 });
}
