// When someone pastes a city link into a chat, the chat app fetches the page to
// build a preview. This gives it that city's weather. People get the page as is.
const CHAT_APPS = /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|pinterest|redditbot|skypeuripreview/i;
const PLACE = /^(id:\d{1,12}|-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?)$/;
const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default async (request, context) => {
  const url = new URL(request.url);
  const place = url.searchParams.get("place") ?? "";
  const page = await context.next();
  if (!CHAT_APPS.test(request.headers.get("user-agent") ?? "") || !PLACE.test(place)) return page;
  const copy = page.clone();
  try {
    const res = await fetch(new URL(`/api/forecast?q=${encodeURIComponent(place)}`, url), { signal: AbortSignal.timeout(5_000) });
    if (!res.ok) return page;
    const { location, current, days } = await res.json();
    const t = (c) => `${Math.round(c)}°C`;
    const title = safe(`${location.name}: ${t(current.temp_c)}, ${current.condition.text}`);
    const text = safe(
      `High ${t(days[0].maxtemp_c)}, low ${t(days[0].mintemp_c)}. Humidity ${current.humidity}%, wind ${Math.round(current.wind_kph)} km/h. See the live sky and forecast.`,
    );
    const html = (await copy.text())
      .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*/, (_, start) => start + title)
      .replace(/(<meta property="og:description" content=")[^"]*/, (_, start) => start + text)
      .replace(/(<meta property="og:url" content=")[^"]*/, (_, start) => start + safe(url.href));
    const headers = new Headers(page.headers);
    headers.delete("content-length");
    headers.delete("etag");
    return new Response(html, { status: page.status, headers });
  } catch {
    return page;
  }
};

export const config = { path: "/", onError: "bypass" };
