import { handle } from "../../server/weather.js";

export default async (request) => {
  const { status, body } = await handle(new URL(request.url), process.env.WEATHERAPI_KEY);
  const headers =
    status === 200
      ? {
          "Cache-Control": "public, max-age=60",
          // Visitors asking for the same thing share one answer for 10 minutes,
          // which keeps the site fast and the WeatherAPI quota low.
          "Netlify-CDN-Cache-Control": "public, durable, max-age=600",
          "Netlify-Vary": "query=q|id|country|region",
        }
      : { "Cache-Control": "no-store" };
  return Response.json(body, { status, headers });
};

export const config = {
  path: ["/api/forecast", "/api/search", "/api/news", "/api/story"],
  rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
