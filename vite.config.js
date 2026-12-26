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

export default defineConfig(({ mode }) => ({
  // No VITE_ prefix on the key, so Vite will not put it in the browser bundle.
  plugins: [react(), weatherApi(loadEnv(mode, process.cwd(), "WEATHERAPI").WEATHERAPI_KEY)],
}));
