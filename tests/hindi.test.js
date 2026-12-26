import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { AIR, outlook, uvName } from "../src/lib/forecast.js";
import { clockText, hourText, makeUnits, skyTime, windFrom } from "../src/lib/format.js";
import { HINDI } from "../src/lib/hindi.js";
import { conditionText, englishNames, loadNames, placeName, setLanguage, t } from "../src/lib/i18n.js";

afterEach(() => setLanguage("en"));
const files = ["src", "src/components", "src/lib"].flatMap((d) => readdirSync(d).filter((f) => /\.jsx?$/.test(f)).map((f) => `${d}/${f}`));

test("every text on the page has Hindi, with the same blanks", () => {
  const used = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map((m) => m[1]));
  const named = [...AIR.map((a) => a.name), ...[0, 3, 6, 8, 11].map(uvName), "N", "SE"];
  const server = ["server/weather.js", "src/useForecast.js"].flatMap((f) =>
    [...readFileSync(f, "utf8").matchAll(/"([A-Z][^"]+\.)"/g)].map((m) => m[1])).filter((s) => !/key|WEATHERAPI_KEY|two letters|Not found/.test(s));
  assert.ok(used.length > 80 && server.length > 5);
  assert.deepEqual([...new Set([...used, ...named, ...server])].filter((text) => !HINDI[text]), []);
  const blanks = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [english, hindi] of Object.entries(HINDI)) assert.equal(blanks(hindi), blanks(english), english);
});

test("times, wind and weather read naturally in Hindi", () => {
  setLanguage("hi");
  const at = (h, m = 0) => h * 3600 + m * 60;
  assert.deepEqual([0, 5, 12, 17, 21].map((h) => hourText(at(h), 0)), ["रात 12 बजे", "सुबह 5 बजे", "दोपहर 12 बजे", "शाम 5 बजे", "रात 9 बजे"]);
  assert.equal(clockText(at(20, 7), 0), "रात 8:07");
  assert.equal(skyTime("05:31 PM"), "शाम 5:31");
  assert.equal(skyTime("No moonrise"), "चंद्रोदय नहीं");
  assert.equal(windFrom("SSE"), "दक्षिण-पूर्व");
  assert.equal(makeUnits(false).speed(12), "12 किमी/घंटा");
  assert.equal(conditionText({ code: 1000, text: "Clear" }, false), "साफ़ आसमान");
  assert.equal(conditionText({ code: 9999, text: "New thing" }), "New thing");
  const hours = [...Array(48)].map((_, i) => ({ time_epoch: at(20 + i), chance_of_rain: i === 14 ? 80 : 0 }));
  assert.equal(outlook(hours, 0), "शुक्रवार सुबह 10 बजे से बारिश की संभावना है।");
  setLanguage("en");
  assert.equal(outlook(hours, 0), "Rain likely from 10 AM on Friday.");
  assert.equal(skyTime("05:31 PM"), "5:31 PM");
  assert.equal(windFrom("SSE"), "SSE");
});

test("place names switch language, and Hindi typing finds English names", async () => {
  await loadNames();
  assert.equal(placeName("Kanpur"), "Kanpur");
  assert.equal((await englishNames("मुम्बई"))[0], "Mumbai");
  assert.equal((await englishNames("दिल्ली"))[0], "Delhi");
  assert.deepEqual(await englishNames("क्षक्षक्ष"), []);
  setLanguage("hi");
  assert.equal(placeName("Kanpur"), "कानपुर");
  assert.equal(placeName("Faithfulganj"), "Faithfulganj");
  assert.equal(t("Not translated"), "Not translated");
});
