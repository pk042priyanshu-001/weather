// Weather stories from NASA Earth Observatory. No key needed. NASA allows its
// text and images on websites when it is credited as the source.
import { ApiError, cached, fetchQuickly } from "./shared.js";

const API = "https://science.nasa.gov/wp-json/wp/v2/posts";
const EARTH_OBSERVATORY = 22453;
const IMAGES = "https://assets.science.nasa.gov/";

// NASA's own topic tags, most specific first.
const TOPICS = {
  "hurricanes-typhoons": "Cyclone", floods: "Flood", wildfires: "Fire", "dust-storms": "Dust storm", droughts: "Drought",
  "extreme-weather-events": "Severe weather", snow: "Snow", "el-nino": "El Niño", "ocean-temperature": "Ocean heat", clouds: "Clouds",
};
// Some weather stories are not tagged, so read the headline too.
const WORDS = [
  [/\b(cyclones?|typhoons?|hurricanes?)\b/i, "Cyclone"],
  [/\bflood(s|ing|ed)?\b/i, "Flood"],
  [/\b(wild)?fires?\b/i, "Fire"],
  [/\bdroughts?\b/i, "Drought"],
  [/\b(heat ?waves?|record heat)\b/i, "Heat"],
  [/\b(storms?|tornado(es)?|blizzards?|monsoon|lightning|rains?|rainfall)\b/i, "Severe weather"],
];

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
const decode = (text) =>
  text.replace(/&(#x?[\da-f]+|\w+);/gi, (all, code) => {
    if (code[0] !== "#") return ENTITIES[code] ?? all;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });
// The page shows this as plain text, never as HTML.
const plain = (html) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([,.;:!?)’”])/g, "$1").trim();

const photo = (src, width) => {
  if (!src?.startsWith(IMAGES)) return null;
  const url = new URL(decode(src));
  url.search = `?w=${width}&h=${Math.round(width / 1.5)}&fit=clip`;
  return url.href;
};
const pageLink = (link) => (link?.startsWith("https://science.nasa.gov/") ? link : "https://science.nasa.gov/earth/earth-observatory/");
const tagsOf = (post) => Object.values(post.class_list ?? {}).map((c) => c.replace("category-", ""));

export function topicOf(post) {
  const tags = tagsOf(post);
  const tagged = Object.keys(TOPICS).find((t) => tags.includes(t));
  if (tagged) return TOPICS[tagged];
  const text = plain(`${post.title.rendered} ${post.excerpt.rendered}`);
  return WORDS.find(([word]) => word.test(text))?.[1] ?? null;
}

const summary = (post) => ({
  id: post.id,
  title: plain(post.title.rendered),
  text: plain(post.excerpt.rendered),
  topic: topicOf(post),
  date: `${post.date_gmt}Z`,
  image: photo(post.featured_image_url, 720),
  link: pageLink(post.link),
});

export function readStory(post) {
  const html = post.content.rendered;
  const caption = /<figcaption[^>]*>([\s\S]*?)<\/figcaption>/.exec(html);
  const body = html.replace(/<(figure|nav|script|style|button|ul|ol|svg)\b[\s\S]*?<\/\1>/g, " ");
  const all = [...body.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map((m) => plain(m[1]));
  // The story ends at its credit line; page furniture follows.
  const end = all.findIndex((p) => /^(NASA Earth Observatory|Astronaut photograph|Images? (courtesy|by)|Photographs?) /.test(p));
  const paragraphs = (end === -1 ? all.slice(0, 6) : all.slice(0, end)).filter(
    (p) => p.length > 40 && !/^(To view this video|Editor’s Note)/.test(p),
  );
  const large = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]).find((src) => src.includes("/images/iotd/") && !/_th\.\w+/.test(src));
  return {
    ...summary(post),
    image: photo(large, 1400) ?? photo(post.featured_image_url, 1400),
    caption: caption ? plain(caption[1]) : "",
    paragraphs,
    credit: end === -1 ? "NASA Earth Observatory" : all[end],
  };
}

async function ask(url) {
  try {
    const { ok, body } = await fetchQuickly(url, 5_000);
    if (ok) return body;
  } catch { /* reported below */ }
  throw new ApiError(502, "The stories could not load right now.");
}

export const news = () =>
  cached("news", 30 * 60_000, async () => {
    const fields = "id,date_gmt,link,title,excerpt,class_list,featured_image_url";
    const posts = await ask(`${API}?science-org=${EARTH_OBSERVATORY}&per_page=60&_fields=${fields}`);
    return posts.map(summary).filter((s) => s.topic && s.image).slice(0, 13);
  });

export const story = async (id) => {
  if (!/^\d{1,10}$/.test(id)) throw new ApiError(400, "That story does not exist.");
  return cached(`story:${id}`, 6 * 60 * 60_000, async () => {
    const fields = "id,date_gmt,link,title,excerpt,class_list,featured_image_url,content,science-org";
    const post = await ask(`${API}/${id}?_fields=${fields}`);
    if (!post["science-org"]?.includes(EARTH_OBSERVATORY)) throw new ApiError(404, "That story does not exist.");
    return readStory(post);
  });
};
