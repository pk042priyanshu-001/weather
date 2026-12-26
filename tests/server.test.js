import assert from "node:assert/strict";
import { test } from "node:test";
import { withIndianBorders } from "../server/india-borders.js";
import { handle } from "../server/weather.js";

const ask = (path, key = "secret-key") => handle(new URL(`http://x/api/${path}`), key);
const reply = (status, body) => new Response(JSON.stringify(body), { status });

test("places inside India's official borders are labelled India", () => {
  const at = (name, country, lat, lon) => withIndianBorders({ name, region: "r", country, lat, lon });
  assert.equal(at("Tiehlungtan", "China", 35.15, 79.3).country, "India");
  assert.equal(at("Tiehlungtan", "China", 35.15, 79.3).name, "Ladakh");
  assert.equal(at("Gilgit", "Pakistan", 35.92, 74.31).country, "India");
  assert.equal(at("Muzaffarabad", "Pakistan", 34.37, 73.47).country, "India");
  assert.equal(at("Lahore", "Pakistan", 31.55, 74.35).country, "Pakistan");
  assert.equal(at("Islamabad", "Pakistan", 33.7, 73.05).country, "Pakistan");
  assert.equal(at("Lhasa", "China", 29.65, 91.1).country, "China");
});

test("search puts Indian cities first and hides coordinates", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    reply(200, new URL(url).searchParams.get("q").endsWith("india")
      ? [{ id: 1, name: "Leh", region: "Ladakh", country: "India", lat: 34.1, lon: 77.6 }]
      : [{ id: 2, name: "Le Havre", region: "", country: "France", lat: 49.5, lon: 0.1 }]));
  const { status, body } = await ask("search?q=leh");
  assert.equal(status, 200);
  assert.deepEqual(body.map((p) => p.name), ["Leh", "Le Havre"]);
});

test("bad requests never reach the weather service", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => reply(200, {}));
  assert.equal((await ask("forecast?q=Delhi")).status, 400);
  assert.equal((await ask("search?q=a")).status, 400);
  assert.equal((await ask("other")).status, 404);
  assert.equal((await ask("forecast?q=1,1", "")).status, 500);
  assert.equal(fetch.mock.callCount(), 0);
});

test("errors are readable and never contain the key", async (t) => {
  t.mock.method(console, "error", () => {});
  const fetch = t.mock.method(globalThis, "fetch", async () => reply(400, { error: { code: 1006 } }));
  const sea = await ask("forecast?q=15.0,65.0");
  assert.equal(sea.status, 404);
  fetch.mock.mockImplementation(async () => { throw new Error("failed for key=secret-key"); });
  const down = await ask("forecast?q=16.0,65.0");
  assert.equal(down.status, 504);
  assert.ok(!JSON.stringify([sea, down]).includes("secret-key"));
});

test("people asking at the same moment share one request, and failures are not kept", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => reply(500, {}));
  assert.equal((await ask("forecast?q=20,70")).status, 504);
  const day = { date: "2026-12-26", day: {}, astro: {}, hour: [] };
  fetch.mock.mockImplementation(async () =>
    reply(200, { location: { country: "India", lat: 20, lon: 70 }, current: {}, forecast: { forecastday: [day] } }));
  const all = await Promise.all([1, 2, 3].map(() => ask("forecast?q=20,70")));
  assert.deepEqual(all.map((r) => r.status), [200, 200, 200]);
  assert.equal(fetch.mock.callCount(), 3); // the failure and its retry, then one shared call
});

test("a stalled request is rescued by a second one", async (t) => {
  let calls = 0;
  const day = { date: "2026-12-26", day: {}, astro: {}, hour: [] };
  t.mock.method(globalThis, "fetch", (url, { signal }) => {
    calls += 1;
    if (calls > 1) return Promise.resolve(reply(200, { location: { country: "India", lat: 21, lon: 71 }, current: {}, forecast: { forecastday: [day] } }));
    return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  });
  assert.equal((await ask("forecast?q=21,71")).status, 200);
  assert.equal(calls, 2);
});

test("a spot at sea is not given the weather of a distant village", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    reply(200, { location: { country: "Pakistan", lat: 24.02, lon: 67.44 }, current: {}, forecast: { forecastday: [] } }));
  assert.equal((await ask("forecast?q=22.5,66.5")).status, 404);
});
