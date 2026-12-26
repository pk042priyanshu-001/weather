import { handle } from "../../server/weather.js";

export default async (request) => {
  const { status, body } = await handle(new URL(request.url), process.env.WEATHERAPI_KEY);
  return Response.json(body, {
    status,
    headers: { "Cache-Control": status === 200 ? "public, max-age=300" : "no-store" },
  });
};

export const config = { path: ["/api/forecast", "/api/search"] };
