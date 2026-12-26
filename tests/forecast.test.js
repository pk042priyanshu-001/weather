import assert from "node:assert/strict";
import { test } from "node:test";
import { outlook, timeline } from "../src/lib/forecast.js";
import { ago, hourText, makeUnits, zoneOffset } from "../src/lib/format.js";

const noon = Date.parse("2026-12-26T06:30:00Z") / 1000; // 12:00 in India
const hours = (chances) => chances.map((c, i) => ({ time_epoch: noon + i * 3600, chance_of_rain: c, chance_of_snow: 0 }));

test("local time works for half-hour time zones", () => {
  const offset = zoneOffset({ localtime: "2026-12-26 9:05", localtime_epoch: Date.parse("2026-12-26T03:35:00Z") / 1000 });
  assert.equal(offset, 19800);
  assert.equal(hourText(noon, offset), "12 PM");
});

test("the timeline starts with the current hour and live reading", () => {
  const all = [...Array(24)].map((_, i) => ({ time_epoch: noon + (i - 12) * 3600, temp_c: i }));
  const list = timeline({ location: { localtime_epoch: noon + 1500 }, current: { temp_c: 99 }, days: [{ hours: all }] });
  assert.equal(list[0].time_epoch, noon);
  assert.equal(list[0].temp_c, 99);
  assert.equal(list.length, 12);
});

test("the outlook names when rain starts and stops", () => {
  assert.equal(outlook(hours([0, 10, 60, 70]), 19800), "Rain likely from 2 PM.");
  assert.equal(outlook(hours([80, 60, 10]), 19800), "Rain likely until 2 PM.");
  assert.equal(outlook(hours([0, 0, 0]), 19800), "No rain expected in the next 3 hours.");
  assert.equal(outlook(hours([...Array(14).fill(0), 90]), 19800), "Rain likely from 2 AM on Sunday.");
});

test("units convert", () => {
  assert.equal(makeUnits(true).temp(0), "32°");
  assert.equal(makeUnits(false).speed(18.2), "18 km/h");
  assert.equal(ago(59), "just now");
  assert.equal(ago(3700), "1 hour ago");
});
