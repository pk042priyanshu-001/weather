import { createRoot } from "react-dom/client";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/poppins/devanagari-400.css";
import "@fontsource/poppins/devanagari-600.css";
import "@fontsource/borel/latin-400.css";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <ErrorBoundary message="Something went wrong while showing the weather.">
    <App />
  </ErrorBoundary>,
);
