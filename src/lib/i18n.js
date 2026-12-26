import { CONDITIONS, HINDI } from "./hindi.js";
import { read, write } from "./storage.js";

let lang = "en";
let names = null; // Hindi place names, loaded only when needed

export const language = () => lang;
export const setLanguage = (next) => {
  lang = next;
};
export const saveLanguage = (next) => {
  setLanguage(next);
  write("language", next);
};
// A visitor's own choice comes first, then the language of a shared link.
export const startLanguage = (search) => {
  const linked = new URLSearchParams(search).get("lang");
  const chosen = read("language", null) ?? linked;
  setLanguage(chosen === "hi" ? "hi" : "en");
  if (linked === "hi" && lang === "hi") write("language", "hi");
  return lang;
};

// English text is the key, so anything without a translation still reads well.
export const t = (text, values = {}) =>
  ((lang === "hi" && HINDI[text]) || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

export const conditionText = ({ code, text }, day = true) => {
  if (lang !== "hi") return text;
  return code === 1000 && !day ? "साफ़ आसमान" : CONDITIONS[code] ?? text;
};

export const loadNames = async () => {
  names ??= (await import("./names-hi.js")).default;
  return names;
};
// Changes whenever names on the map need drawing again.
export const nameVersion = () => `${lang}${names ? 1 : 0}`;
export const placeName = (name) => (lang === "hi" && names?.[name]) || name;
export const areaName = (area) => (area ?? "").split(", ").map(placeName).join(", ");

export const isHindi = (text) => /[\u0900-\u097f]/.test(text);
// Hindi names have several accepted spellings (मुम्बई, मुंबई). Compare without them.
const plain = (text) =>
  text.normalize("NFD").replace(/\u093c/g, "").replace(/\u0901/g, "\u0902").replace(/[ङञणनम]\u094d(?=[क-ह])/g, "\u0902");
// The search service knows English names only.
export async function englishNames(query) {
  const wanted = plain(query);
  const found = Object.entries(await loadNames()).filter(([, hindi]) => plain(hindi).startsWith(wanted));
  const exact = found.filter(([, hindi]) => plain(hindi) === wanted);
  const seen = new Set();
  return [...exact, ...found].filter(([, hindi]) => !seen.has(hindi) && seen.add(hindi)).slice(0, 3).map(([english]) => english);
}
