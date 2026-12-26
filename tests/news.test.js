import assert from "node:assert/strict";
import { test } from "node:test";
import { mentions, readStory, topicOf } from "../server/news.js";
import { handle } from "../server/weather.js";

const post = (over = {}) => ({
  id: 7,
  date_gmt: "2026-10-29T04:00:00",
  link: "https://science.nasa.gov/earth/earth-observatory/arnab/",
  title: { rendered: "Arnab Strikes India &#8217;s Coast" },
  excerpt: { rendered: "<p>The storm made landfall.</p>" },
  class_list: ["category-earth-observatory", "category-hurricanes-typhoons"],
  featured_image_url: "https://assets.science.nasa.gov/a/images/iotd/x_th.jpg?w=720",
  "science-org": [22453],
  content: {
    rendered: `<nav><p>Menu</p></nav><svg><path d="m1 1"/></svg>
      <figure><img src="https://assets.science.nasa.gov/a/images/iotd/x.jpg?w=2048&amp;h=1"/><figcaption>A storm.</figcaption></figure>
      <p>The first storm of the season <a href="#">formed</a> in the Bay of Bengal &amp; moved west.</p>
      <p>JPEG</p><p>NASA Earth Observatory image by Someone.</p><p>Subscribe to the newsletter and get the Earth in your inbox.</p>`,
  },
  ...over,
});
const reply = (body) => new Response(JSON.stringify(body), { status: 200 });

test("a story keeps its text, photo and credit, and drops page furniture", () => {
  const s = readStory(post());
  assert.deepEqual(s.paragraphs, ["The first storm of the season formed in the Bay of Bengal & moved west."]);
  assert.equal(s.caption, "A storm.");
  assert.equal(s.credit, "NASA Earth Observatory image by Someone.");
  assert.equal(s.image, "https://assets.science.nasa.gov/a/images/iotd/x.jpg?w=1400&h=933&fit=clip");
  assert.equal(s.title, "Arnab Strikes India’s Coast");
});

test("only weather stories are kept", () => {
  const titled = (rendered, tag) => topicOf(post({ title: { rendered }, excerpt: { rendered: "" }, class_list: [`category-${tag}`] }));
  assert.equal(titled("Anything", "floods"), "Flood");
  assert.equal(titled("Aqua Satellite Eyes Punjab Fires", "aqua"), "Fire");
  assert.equal(titled("Tossing Fireworks from Cloud to Cloud", "earth-at-night"), null);
  assert.equal(titled("Georgia’s Pecan Belt", "agriculture"), null);
});

test("news works without a weather key, and only serves Earth Observatory stories", async (t) => {
  const ask = (path) => handle(new URL(`http://x/api/${path}`), "");
  const fetch = t.mock.method(globalThis, "fetch", async () => reply([post(), post({ id: 8, class_list: ["category-land-cover"], title: { rendered: "Rocks" }, excerpt: { rendered: "" } })]));
  const { status, body } = await ask("news");
  assert.equal(status, 200);
  assert.deepEqual(body.map((s) => s.id), [7]);
  fetch.mock.mockImplementation(async () => reply(post({ "science-org": [19791] })));
  assert.equal((await ask("story?id=99")).status, 404);
  assert.equal((await ask("story?id=../users")).status, 400);
});

test("place names match whole words, and the Indian Ocean is not India", () => {
  assert.ok(mentions("Heat waves strike India", ["India"]));
  assert.ok(mentions("The Indian coast", ["India"]));
  assert.ok(mentions("Snow in the U.S. Midwest", ["U.S."]));
  assert.ok(!mentions("Cyclones over the Indian Ocean", ["India"]));
  assert.ok(!mentions("Floods in Indiana", ["India"]));
  assert.ok(!mentions("Nigeria floods", ["Niger"]));
});

test("local news prefers stories that name the place, newest first", async (t) => {
  const at = (id, date, title) => post({ id, date_gmt: date, title: { rendered: title }, excerpt: { rendered: "" } });
  t.mock.method(globalThis, "fetch", async () => reply([
    at(1, "2024-01-01T00:00:00", "Peru floods"), at(2, "2025-01-01T00:00:00", "Peru storm"), at(3, "2026-01-01T00:00:00", "Elsewhere"),
    at(4, "2023-01-01T00:00:00", "Peru rain"), at(5, "2022-01-01T00:00:00", "Peru snow"),
  ]));
  const get = (query) => handle(new URL(`http://x/api/news?${query}`), "");
  assert.deepEqual((await get("country=Peru&region=Lima")).body.map((s) => s.id), [2, 1, 4, 5]);
  assert.equal((await get("country=%3Cscript%3E")).status, 400);
});
