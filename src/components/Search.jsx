import { useEffect, useState } from "react";

export default function Search({ onPick }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const query = text.trim();

  useEffect(() => {
    setResults(null);
    setError("");
    setActive(0);
    if (query.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: abort.signal });
        const body = await res.json();
        if (res.ok) setResults(body);
        else setError(body.error);
      } catch {
        if (!abort.signal.aborted) setError("Search is not available right now.");
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  const choose = (place) => {
    setText("");
    onPick(`id:${place.id}`);
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") setText("");
    if (!results?.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    }
    if (event.key === "Enter") choose(results[active]);
  };

  const message = error || (results?.length === 0 ? "No place found. Check the spelling or try a bigger city nearby." : "");

  return (
    <div className="search">
      <input
        type="text"
        role="combobox"
        aria-label="Search for a city"
        aria-expanded={Boolean(results?.length)}
        aria-controls="places"
        aria-activedescendant={results?.length ? `place-${results[active].id}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search for a city"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {results?.length > 0 && (
        <ul id="places" role="listbox" aria-label="Places">
          {results.map((place, i) => (
            <li
              key={place.id}
              id={`place-${place.id}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(place)}
            >
              {place.name}
              <span>{[place.region, place.country].filter(Boolean).join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="search-message" role="status">{message}</p>}
    </div>
  );
}
