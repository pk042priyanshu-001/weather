import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { handle } from "./server/weather.js";

// Serves /api/* locally the same way the Netlify function does in production.
const weatherApi = (key) => {
  const use = (server) => {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith("/api/")) return next();
      const { status, body } = await handle(new URL(req.url, "http://localhost"), key);
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(body));
    });
  };
  return { name: "weather-api", configureServer: use, configurePreviewServer: use };
};

// Chat apps need full addresses in link previews. Netlify sets URL when building.
const linkPreview = () => ({
  name: "link-preview",
  transformIndexHtml: () => {
    const site = process.env.URL;
    if (!site) return [];
    const meta = (attrs) => ({ tag: "meta", attrs, injectTo: "head" });
    return [
      meta({ property: "og:url", content: `${site}/` }),
      meta({ property: "og:image", content: `${site}/share.jpg` }),
      meta({ property: "og:image:width", content: "1200" }),
      meta({ property: "og:image:height", content: "630" }),
      meta({ name: "twitter:card", content: "summary_large_image" }),
    ];
  },
});

export default defineConfig(({ mode }) => ({
  // No VITE_ prefix on the key, so Vite will not put it in the browser bundle.
  plugins: [react(), linkPreview(), weatherApi(loadEnv(mode, process.cwd(), "WEATHERAPI").WEATHERAPI_KEY)],
}));
