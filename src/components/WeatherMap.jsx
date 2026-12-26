import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { feature } from "topojson-client";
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
const LAST_HOUR = 66;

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
  const fits = (box) => {
    if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return false;
    taken.push(box);
    return true;
  };
  const write = (name, lat, lon, kind) => {
    if (!bounds.contains([lat, lon])) return;
    const { x, y } = map.latLngToContainerPoint([lat, lon]);
    const half = name.length * (kind === "country" ? 4.6 : 3.6) + 6;
    const box = kind === "country" ? [x - half, y - 10, x + half, y + 10] : [x - 5, y - 9, x + half * 2 + 4, y + 9];
    if (!fits(box)) return;
    const html = document.createElement("span");
    html.textContent = name;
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
}

export default function WeatherMap({ location }) {
  const { lat, lon, name, localtime, localtime_epoch } = location;
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const [layer, setLayer] = useState(LAYERS[0]);
  const [ahead, setAhead] = useState(0);
  const [failed, setFailed] = useState(false);

  const epoch = (Math.floor(localtime_epoch / 3600) + ahead) * 3600;
  // Difference between the city's clock and UTC, to the nearest quarter hour.
  const offset = Math.round((Date.parse(`${localtime.replace(" ", "T")}:00Z`) / 1000 - localtime_epoch) / 900) * 900;
  const time = new Date((epoch + offset) * 1000).toLocaleString("en-US", {
    timeZone: "UTC", weekday: "short", hour: "numeric", minute: "2-digit",
  });
  const label = ahead === 0 ? "Now" : time;

  useEffect(() => {
    const m = L.map(box.current, { minZoom: 3, maxZoom: 9, scrollWheelZoom: false,
      maxBounds: [[-75, -190], [85, 190]], maxBoundsViscosity: 1,
    });
    m.attributionControl.setPrefix(false);
    m.attributionControl.addAttribution(
      'Borders: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (India edition), ' +
        'states: <a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 4.0, simplified)',
    );
    const pane = (name, z) => {
      m.createPane(name).style.cssText = `z-index:${z};pointer-events:none`;
      return L.canvas({ pane: name, padding: 0.4 });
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
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    map.current.setView([lat, lon], 5);
    marker.current?.remove();
    marker.current = L.circleMarker([lat, lon], {
      radius: 8, color: "#0b1424", weight: 3, fillColor: "#ffc45c", fillOpacity: 1,
    }).bindTooltip(name, { permanent: true, direction: "top", offset: [0, -8] }).addTo(map.current);
  }, [lat, lon, name]);

  useEffect(() => {
    let live = true;
    const m = map.current;
    const names = L.layerGroup();
    const layers = [names];
    let redraw;
    loadBaseMap()
      .then(([countries, states, cities]) => {
        if (!live) return;
        const draw = (data, pane, style) =>
          layers.push(L.geoJSON(data, { pane, interactive: false, style, renderer: pane === "land" ? m.landCanvas : m.lineCanvas }).addTo(m));
        draw(countries, "land", { stroke: false, fillColor: "#f4f1e8", fillOpacity: 1 });
        draw(states, "borders", { color: "#4b5568", weight: 0.8, opacity: 0.6, fill: false });
        draw(countries, "borders", { color: "#28324a", weight: 1.4, opacity: 0.85, fill: false });
        names.addTo(m);
        redraw = () => drawLabels(m, names, countries.features, cities, { lat, lon, name });
        m.on("moveend", redraw);
        redraw();
      })
      .catch((e) => {
        console.error(e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      if (redraw) m.off("moveend", redraw);
      layers.forEach((l) => l.remove());
    };
  }, [lat, lon, name]);

  const shown = useRef(null);
  useEffect(() => {
    // Wait for the slider to settle, then swap once the new hour has loaded.
    let next;
    const timer = setTimeout(() => {
      setFailed(false);
      next = L.tileLayer(tiles(layer.id, epoch), {
        pane: "weather", noWrap: true, maxNativeZoom: 6, opacity: 0.8, attribution: "Weather: WeatherAPI.com",
      });
      next.on("tileerror", () => setFailed(true));
      next.once("load", () => {
        if (shown.current !== next) shown.current?.remove();
        shown.current = next;
      });
      next.addTo(map.current);
    }, 180);
    return () => {
      clearTimeout(timer);
      if (next && shown.current !== next) next.remove();
    };
  }, [layer, epoch]);

  return (
    <>
      <div className="map-layers" role="group" aria-label="Map layer">
        {LAYERS.map((l) => (
          <button key={l.id} aria-pressed={l === layer} onClick={() => setLayer(l)}>{l.name}</button>
        ))}
      </div>
      <div className="map" ref={box} role="region" aria-label={`${layer.name} map around ${name}`} />
      <div className="map-time">
        <label htmlFor="map-hour">{label}</label>
        <input
          id="map-hour"
          type="range"
          min="0"
          max={LAST_HOUR}
          value={ahead}
          aria-valuetext={label}
          onChange={(event) => setAhead(Number(event.target.value))}
        />
        <p className="legend">
          {layer.low}
          <span style={{ background: `linear-gradient(90deg, ${layer.scale})` }} />
          {layer.high}
        </p>
      </div>
      {failed && <p className="hint" role="status">Some of the map could not load. Try another hour or layer.</p>}
    </>
  );
}
