import assert from "node:assert/strict";
import { test } from "node:test";
import preview from "../netlify/edge-functions/preview.js";
import { makeUnits } from "../src/lib/format.js";
import { cardFacts, shareLink, shareText } from "../src/lib/share.js";

const data = {
  q: "26.4499,80.3319",
  location: { name: "Kanpur", lat: 26.467, lon: 80.35 },
  current: {
    temp_c: 23.4, condition: { text: "Smoky haze" }, wind_kph: 9, wind_dir: "SE", gust_kph: 18, humidity: 56, dewpoint_c: 15, vis_km: 8,
    cloud: 95, pressure_mb: 1014, air_quality: { "us-epa-index": 3, pm2_5: 40.2, pm10: 60 },
  },
  days: [{ maxtemp_c: 26, mintemp_c: 17, uv: 4.6, daily_chance_of_rain: 10, daily_chance_of_snow: 0, totalprecip_mm: 0,
    astro: { sunrise: "07:11 AM", sunset: "05:31 PM", moon_phase: "Waning Gibbous", moon_illumination: 88 } }],
};

test("the link never holds the visitor's own position", () => {
  assert.equal(shareLink(data, "https://w.app"), "https://w.app/?place=26.47,80.35");
  assert.equal(shareLink({ ...data, q: "id:5" }, "https://w.app"), "https://w.app/?place=id:5");
});

test("the card lists every reading, and copes without air quality", () => {
  const units = makeUnits(false);
  assert.equal(cardFacts(data, units).length, 9);
  assert.deepEqual(cardFacts(data, units)[0], ["Air quality", "Unhealthy for some", "PM2.5 40, PM10 60"]);
  assert.equal(cardFacts({ ...data, current: { ...data.current, air_quality: undefined } }, units).length, 8);
  assert.match(shareText(data, units), /^Kanpur now: 23°, smoky haze\. Today's high 26°, low 17°\./);
});

const PAGE = '<title>Site</title><meta property="og:title" content="Site" /><meta property="og:description" content="About" />';
const visit = async (agent, place) => {
  const context = { next: async () => new Response(PAGE, { headers: { "content-type": "text/html" } }) };
  return (await preview(new Request(`https://w.app/?place=${place}`, { headers: { "user-agent": agent } }), context)).text();
};
test("chat apps see the city's weather, people get the normal page", async (t) => {
  const evil = { ...data, location: { ...data.location, name: 'Kan"<script>' } };
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(evil)));
  assert.equal(await visit("Mozilla/5.0 Chrome", "id:5"), PAGE);
  assert.equal(await visit("WhatsApp/2.24", "javascript:1"), PAGE);
  assert.equal(fetch.mock.callCount(), 0);
  const html = await visit("WhatsApp/2.24", "id:5");
  assert.match(html, /og:title" content="Kan&#34;&#60;script&#62;: 23°C, Smoky haze"/);
  assert.match(html, /High 26°C, low 17°C/);
  fetch.mock.mockImplementation(async () => { throw new Error("down"); });
  assert.equal(await visit("WhatsApp/2.24", "id:5"), PAGE);
});
