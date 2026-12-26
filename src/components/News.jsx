import { useCallback, useEffect, useRef, useState } from "react";
import { read, write } from "../lib/storage.js";

const dateOf = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

async function load(path) {
  const res = await fetch(path);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

const loaded = new Map(); // so switching back and forth is instant
const NAMES = { "United States of America": "the United States", "United Kingdom": "the United Kingdom", Philippines: "the Philippines", Netherlands: "the Netherlands" };

export default function News({ country, region }) {
  const [scope, setScope] = useState(() => (read("news-scope", "local") === "global" ? "global" : "local"));
  const local = scope === "local" && Boolean(country);
  const path = local ? `/api/news?${new URLSearchParams({ country, region: region ?? "" })}` : "/api/news";
  const place = NAMES[country] ?? country;
  const section = useRef(null);
  const [near, setNear] = useState(false);
  const [stories, setStories] = useState(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);

  // Load only when the visitor scrolls close to the section.
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "800px" });
    watcher.observe(section.current);
    return () => watcher.disconnect();
  }, []);

  const [attempt, setAttempt] = useState(0);
  const fetchStories = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    if (!near) return;
    let live = true;
    setFailed(false);
    setAll(false);
    setStories(loaded.get(path) ?? null);
    if (loaded.has(path)) return;
    load(path).then(
      (list) => {
        loaded.set(path, list);
        if (live) setStories(list);
      },
      () => live && setFailed(true),
    );
    return () => { live = false; };
  }, [near, path, attempt]);
  const choose = (next) => {
    setScope(next);
    write("news-scope", next);
  };

  const shown = all ? stories : stories?.slice(0, 7);
  return (
    <section className="panel news" ref={section} aria-busy={!stories && !failed}>
      <div className="news-head">
        <h2>{local ? `Weather stories in and around ${place}` : "Weather stories around the world"}</h2>
        <div className="segments" role="group" aria-label="Which stories to show">
          <button aria-pressed={scope === "local"} onClick={() => choose("local")}>Local</button>
          <button aria-pressed={scope === "global"} onClick={() => choose("global")}>Global</button>
        </div>
      </div>
      {failed && (
        <div className="news-failed" role="alert">
          <p>The stories could not load right now.</p>
          <button onClick={fetchStories}>Try again</button>
        </div>
      )}
      {stories?.length === 0 && (
        <div className="news-failed" role="status">
          <p>NASA has no weather stories about {place} yet.</p>
          <button onClick={() => choose("global")}>See global stories</button>
        </div>
      )}
      {!failed && stories?.length !== 0 && (
        <ol>
          {(shown ?? Array(7).fill(null)).map((s, i) => (
            <li key={s?.id ?? i}>
              {s ? (
                <button onClick={() => setOpen(s)} aria-haspopup="dialog">
                  <img src={s.image} alt="" loading="lazy" width="720" height="480" />
                  <span className="news-text">
                    <span className="meta">{s.topic}, {dateOf(s.date)}</span>
                    <strong>{s.title}</strong>
                    <span className="excerpt">{s.text}</span>
                  </span>
                </button>
              ) : (
                <span className="news-wait" />
              )}
            </li>
          ))}
        </ol>
      )}
      {stories?.length > 7 && !all && <button className="more" onClick={() => setAll(true)}>Show {stories.length - 7} more</button>}
      <p className="hint">Stories and photos: NASA Earth Observatory. NASA does not endorse this site.</p>
      {open && <Story summary={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Story({ summary, onClose }) {
  const dialog = useRef(null);
  const [story, setStory] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
    document.documentElement.classList.add("reading");
    return () => document.documentElement.classList.remove("reading");
  }, []);
  useEffect(() => {
    let live = true;
    load(`/api/story?id=${summary.id}`).then((s) => live && setStory(s), () => live && setFailed(true));
    return () => { live = false; };
  }, [summary.id]);

  return (
    <dialog
      ref={dialog}
      className="story"
      aria-labelledby="story-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <article>
        <button className="story-close" onClick={() => dialog.current.close()}>Close</button>
        <figure>
          <img src={story?.image ?? summary.image} alt={story?.caption || summary.text} />
          {story?.caption && <figcaption>{story.caption}</figcaption>}
        </figure>
        <div className="story-body">
          <p className="meta">{summary.topic}, {dateOf(summary.date)}</p>
          <h2 id="story-title">{summary.title}</h2>
          <p className="lead">{summary.text}</p>
          {story?.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          {!story && !failed && <p className="story-wait" role="status">Loading the full story…</p>}
          {failed && <p role="alert">The full story could not load here. You can still read it on NASA’s site.</p>}
          {story && <p className="hint">{story.credit}</p>}
          <p><a href={summary.link} target="_blank" rel="noreferrer">Read it on NASA Earth Observatory</a></p>
        </div>
      </article>
    </dialog>
  );
}
