import { useEffect, useRef, useState } from "react";
import { areaName, englishNames, isHindi, placeName, t } from "../lib/i18n.js";
import { Icon } from "./Icons.jsx";

async function find(query, signal) {
  const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.error), { shown: true });
  return body.map((p) => ({ q: `id:${p.id}`, name: p.name, area: [p.region, p.country].filter(Boolean).join(", ") }));
}

export default function Search({ saved, onPick }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const query = text.trim();

  useEffect(() => {
    setResults(null);
    setError("");
    setActive(0);
    if (query.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const queries = isHindi(query) ? await englishNames(query) : [query];
        const lists = await Promise.all(queries.map((name) => find(name, abort.signal)));
        if (!abort.signal.aborted) setResults([...new Map(lists.flat().map((p) => [p.q, p])).values()].slice(0, 10));
      } catch (e) {
        if (!abort.signal.aborted) setError(e.shown ? e.message : "Search is not available right now.");
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "/" && !/^(input|textarea|select)$/i.test(event.target.tagName)) {
        event.preventDefault();
        input.current.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const list = open ? (query ? results : saved) ?? [] : [];
  const message = open && query && (error ? t(error) : results?.length === 0 ? t("No place found. Check the spelling, or click it on the map.") : "");

  const choose = ({ q, name, area }) => {
    setText("");
    setOpen(false);
    input.current.blur();
    onPick({ q, name, area });
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      setText("");
      input.current.blur();
    }
    if (!list.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i + (event.key === "ArrowDown" ? 1 : -1) + list.length) % list.length);
    }
    if (event.key === "Enter") choose(list[Math.min(active, list.length - 1)]);
  };

  return (
    <div className="search">
      <Icon name="search" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={t("Search for a city")}
        aria-expanded={list.length > 0}
        aria-controls="places"
        aria-activedescendant={list.length ? `place-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("Search for a city")}
        value={text}
        onFocus={() => { setActive(0); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onChange={(event) => { setOpen(true); setText(event.target.value); }}
        onKeyDown={onKeyDown}
      />
      {(list.length > 0 || message) && (
        <div className="search-menu">
          {!query && <p className="search-title">{t("Saved cities")}</p>}
          {message && <p role="status">{message}</p>}
          <ul id="places" role="listbox" aria-label={query ? t("Places") : t("Saved cities")}>
            {list.map((place, i) => (
              <li
                key={place.q}
                id={`place-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(place)}
              >
                {placeName(place.name)}
                <span>{areaName(place.area)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
