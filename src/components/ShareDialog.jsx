import { useEffect, useRef, useState } from "react";
import { drawCard } from "../lib/card.js";
import { placeName, t } from "../lib/i18n.js";
import { shareLink, shareText } from "../lib/share.js";
import { WeatherIcon } from "./Icons.jsx";

const { origin, host, hostname } = window.location;
const site = /^(localhost|127\.|\[)/.test(hostname) ? "" : host;

export default function ShareDialog({ data, area, offset, units, onClose }) {
  const dialog = useRef(null);
  const canvas = useRef(null);
  const icon = useRef(null);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");
  // Keep the card as it was when opened, even if the weather refreshes.
  const [card] = useState({ data, area, offset, units });
  const { name: english } = card.data.location;
  const name = placeName(english);
  const link = shareLink(card.data, origin);
  const text = shareText(card.data, card.units);

  useEffect(() => {
    dialog.current.showModal();
  }, []);
  useEffect(() => {
    let live = true;
    const fail = () => live && setStatus(t("The picture could not be made. You can still share the link."));
    drawCard(canvas.current, { ...card, site, icon: icon.current.querySelector("svg") })
      .then(() => canvas.current?.toBlob((blob) => {
        if (!live) return;
        if (!blob) return fail();
        const slug = english.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-");
        setFile(new File([blob], `${slug}-weather.png`, { type: "image/png" }));
      }, "image/png"))
      .catch((error) => {
        console.error(error);
        fail();
      });
    return () => { live = false; };
  }, [card, english]);

  const canShare = Boolean(navigator.share);
  const share = async () => {
    const message = { title: t("{name} weather", { name }), text: `${text} ${link}` };
    try {
      await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { ...message, files: [file] } : message);
    } catch (error) {
      if (error.name !== "AbortError") setStatus(t("Sharing did not work. Try downloading the picture."));
    }
  };
  const download = () => {
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setStatus(t("Picture downloaded."));
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${link}`);
      setStatus(t("Text and link copied."));
    } catch {
      setStatus(t("Copy this link: {link}", { link }));
    }
  };

  return (
    <dialog
      ref={dialog}
      className="share-dialog"
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="share-icon" ref={icon} aria-hidden="true">
        <WeatherIcon condition={card.data.current.condition} day={card.data.current.is_day === 1} />
      </div>
      <div className="share-layout">
        <div className="share-preview" aria-busy={!file}>
          <canvas ref={canvas} role="img" aria-label={t("Weather card. {text}", { text })} />
        </div>
        <div className="share-actions">
          <h2 id="share-title">{t("Share {name}’s weather", { name })}</h2>
          <p>{t("The link opens this city’s live forecast.")}</p>
          {canShare && <button className="primary" onClick={share} disabled={!file && !status}>{t("Share card")}</button>}
          <button className={canShare ? undefined : "primary"} onClick={download} disabled={!file}>{t("Download picture")}</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer">{t("Send link on WhatsApp")}</a>
          <button className="half" onClick={copy}>{t("Copy text and link")}</button>
          <button className="half" onClick={() => dialog.current.close()}>{t("Close")}</button>
          <p className="status" role="status">{status}</p>
        </div>
      </div>
    </dialog>
  );
}
