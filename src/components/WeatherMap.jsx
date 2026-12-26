import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { feature } from "topojson-client";
import { nameVersion, placeName, t } from "../lib/i18n.js";
import "leaflet/dist/leaflet.css";

// Free WeatherAPI.com tiles: no key, hourly for 3 days, sharpest at zoom 6.
const tiles = (layer, epoch) => {
  const stamp = new Date(epoch * 1000).toISOString().slice(0, 13).replace(/[-T]/g, "");
  return `https://weathermaps.weatherapi.com/${layer}/tiles/${stamp}/{z}/{x}/{y}.png`;
};
const LAYERS = [
  { id: "precip", name: "Rain", low: "Dry", high: "Heavy", scale: "#fff, #9fd0ff, #1e80f0, #ffe11a" },
  { id: "tmp2m", name: "Temperature", low: "Cold", high: "Hot", scale: "#2f6fe8, #7fe9ff, #ffee00, #ff8c00" },
  { id: "wind", name: "Wind", low: "Calm", high: "Strong", scale: "#fff, #b5d6ff, #4a9bff" },
  { id: "pressure", name: "Pressure", low: "Low", high: "High", scale: "#9fdcff, #fbeec0, #f08a45, #dc2f1e" },
];
// How far ahead the free map tiles reach.
const MAP_HOURS = 70;

// The base map is drawn from our own files, not from a tile service, because
// most tile services do not show India's official borders. countries.json is
// Natural Earth's India edition (Jammu & Kashmir, Ladakh and Arunachal Pradesh
// in full). See README before replacing it.
const topo = (file) =>
  fetch(file)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`${file}: ${res.status}`))))
    .then((data) => (data.objects ? feature(data, Object.values(data.objects)[0]) : data));
let baseMap;
const loadBaseMap = () =>
  (baseMap ??= Promise.all(["/map/countries.json", "/map/india-states.json", "/map/cities.json"].map(topo)).catch((e) => {
    baseMap = null;
    throw e;
  }));

// Writes as many names as fit without overlapping, most important first.
function drawLabels(map, group, countries, cities, home) {
  group.clearLayers();
  const zoom = map.getZoom();
  const bounds = map.getBounds();
  const taken = [];
  const hits = [];
  const fits = (box) => {
    if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return false;
    taken.push(box);
    return true;
  };
  const write = (name, lat, lon, kind) => {
    if (!bounds.contains([lat, lon])) return;
    const { x, y } = map.latLngToContainerPoint([lat, lon]);
    const shown = placeName(name);
    const half = shown.length * (kind === "country" ? 4.6 : 3.6) + 6;
    const box = kind === "country" ? [x - half, y - 10, x + half, y + 10] : [x - 5, y - 9, x + half * 2 + 4, y + 9];
    if (!fits(box)) return;
    if (kind === "city") hits.push({ box, name, lat, lon });
    const html = document.createElement("span");
    html.textContent = shown;
    L.marker([lat, lon], {
      pane: "names", interactive: false, keyboard: false,
      icon: L.divIcon({ className: `map-name ${kind}`, html, iconSize: [0, 0] }),
    }).addTo(group);
  };
  const h = map.latLngToContainerPoint([home.lat, home.lon]);
  const w = home.name.length * 4.5 + 14;
  taken.push([h.x - w, h.y - 44, h.x + w, h.y + 12]);
  if (zoom <= 6) {
    for (const { properties: c } of countries) if (c.rank <= zoom) write(c.name, c.y, c.x, "country");
  }
  for (const [name, lat, lon, rank] of cities) if (rank <= zoom - 1) write(name, lat, lon, "city");
  map.cityHits = hits;
}

export default function WeatherMap({ location, epoch, hoursAhead, temp, pending, onPick }) {
  const { lat, lon } = location;
  const name = placeName(location.name);
  const names = nameVersion();
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const pick = useRef(onPick);
  const [layer, setLayer] = useState(LAYERS[0]);
  const [failed, setFailed] = useState(false);
  const covered = hoursAhead <= MAP_HOURS;
  const tileHour = Math.floor(epoch / 3600) * 3600;
  pick.current = onPick;

  useEffect(() => {
    const m = L.map(box.current, {
      minZoom: 3, maxZoom: 9, scrollWheelZoom: false, maxBounds: [[-75, -190], [85, 190]], maxBoundsViscosity: 1,
    });
    m.attributionControl.setPrefix(false);
    m.attributionControl.addAttribution(
      'Weather: WeatherAPI.com. Borders: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (India edition), ' +
        '<a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 4.0, simplified)',
    );
    const pane = (id, z) => {
      m.createPane(id).style.cssText = `z-index:${z};pointer-events:none`;
      return L.canvas({ pane: id, padding: 0.4 });
    };
    m.landCanvas = pane("land", 250);
    // Sea. It has to be a drawn layer for the weather colours to blend with it.
    L.rectangle([[-89, -400], [89, 400]], {
      pane: "land", renderer: m.landCanvas, interactive: false, stroke: false, fillColor: "#bcd8ea", fillOpacity: 1,
    }).addTo(m);
    // The weather tiles have a white background; multiplying makes it clear.
    pane("weather", 300);
    m.getPane("weather").style.mixBlendMode = "multiply";
    m.lineCanvas = pane("borders", 350);
    pane("names", 450);

    // One click picks a place; a double click only zooms.
    let timer;
    m.on("click", ({ containerPoint: { x, y }, latlng }) => {
      clearTimeout(timer);
      const spot = latlng.wrap();
      const city = m.cityHits?.find(({ box: b }) => x > b[0] - 6 && x < b[2] + 6 && y > b[1] - 6 && y < b[3] + 6);
      timer = setTimeout(() => {
        const [a, b] = city ? [city.lat, city.lon] : [spot.lat, spot.lng];
        pick.current({ q: `${a.toFixed(2)},${b.toFixed(2)}`, name: city?.name, lat: a, lon: b });
      }, 260);
    });
    m.on("dblclick", () => clearTimeout(timer));
    m.setView([lat, lon], 5);
    map.current = m;
    return () => {
      clearTimeout(timer);
      m.remove();
      map.current = null;
    };
    // The map is created once; later moves happen below.
  }, []);

  // The pin: jumps to a clicked spot at once, then shows its temperature.
  const pin = pending ?? { lat, lon };
  const pinText = pending ? `${pending.name ? placeName(pending.name) : t("Loading")}…` : `${name}, ${temp}`;
  useEffect(() => {
    const m = map.current;
    if (!m.getBounds().pad(-0.1).contains([pin.lat, pin.lon])) m.setView([pin.lat, pin.lon], Math.max(m.getZoom(), 5));
    marker.current ??= L.circleMarker([pin.lat, pin.lon], {
      radius: 8, color: "#0b1424", weight: 3, fillColor: "#ffc45c", fillOpacity: 1, interactive: false,
    }).bindTooltip("", { permanent: true, direction: "top", offset: [0, -8] }).addTo(m);
    marker.current.setLatLng([pin.lat, pin.lon]);
    const text = document.createElement("span");
    text.textContent = pinText;
    marker.current.setTooltipContent(text);
  }, [pin.lat, pin.lon, pinText]);
  useEffect(() => () => { marker.current = null; }, []);

  const home = useRef(null);
  home.current = { lat: pin.lat, lon: pin.lon, name: pinText };
  const redraw = useRef(null);
  useEffect(() => {
    let live = true;
    const m = map.current;
    loadBaseMap()
      .then(([countries, states, cities]) => {
        if (!live) return;
        const draw = (data, paneName, style) =>
          L.geoJSON(data, {
            pane: paneName, interactive: false, style, renderer: paneName === "land" ? m.landCanvas : m.lineCanvas,
          }).addTo(m);
        draw(countries, "land", { stroke: false, fillColor: "#f4f1e8", fillOpacity: 1 });
        draw(states, "borders", { color: "#4b5568", weight: 0.8, opacity: 0.6, fill: false });
        draw(countries, "borders", { color: "#28324a", weight: 1.4, opacity: 0.85, fill: false });
        const names = L.layerGroup().addTo(m);
        redraw.current = () => drawLabels(m, names, countries.features, cities, home.current);
        m.on("moveend", redraw.current);
        redraw.current();
      })
      .catch((e) => {
        console.error(e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      redraw.current = null;
    };
  }, []);
  useEffect(() => redraw.current?.(), [pin.lat, pin.lon, pinText, names]);

  // Keep the old hour visible until the new one has loaded, so playing the
  // forecast does not flicker.
  const stack = useRef([]);
  useEffect(() => {
    if (!covered) {
      stack.current.forEach((l) => l.remove());
      stack.current = [];
      return;
    }
    const timer = setTimeout(() => {
      setFailed(false);
      const next = L.tileLayer(tiles(layer.id, tileHour), { pane: "weather", noWrap: true, maxNativeZoom: 6, opacity: 0.8 });
      next.on("tileerror", () => stack.current.at(-1) === next && setFailed(true));
      next.once("load", () => {
        const i = stack.current.indexOf(next);
        if (i > 0) stack.current.splice(0, i).forEach((l) => l.remove());
      });
      stack.current.push(next);
      next.addTo(map.current);
    }, 90);
    return () => clearTimeout(timer);
  }, [layer, tileHour, covered]);
  useEffect(() => () => { stack.current = []; }, []);

  return (
    <>
      <div className="map-bar">
        <div className="segments" role="group" aria-label={t("Map layer")}>
          {LAYERS.map((l) => (
            <button key={l.id} aria-pressed={l === layer} onClick={() => setLayer(l)}>{t(l.name)}</button>
          ))}
        </div>
        <p className="legend">
          {t(layer.low)}
          <span style={{ background: `linear-gradient(90deg, ${layer.scale})` }} />
          {t(layer.high)}
        </p>
      </div>
      <div className="map" ref={box} role="region" aria-label={t("{layer} map around {place}. Click a place to see its weather.", { layer: t(layer.name), place: name })} />
      <p className="hint" role="status">
        {!covered
          ? t("The map covers the next 3 days only.")
          : failed
            ? t("Some of the map could not load. Try another hour or layer.")
            : t("Select any place on the map to see its weather.")}
      </p>
    </>
  );
}
