import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./theme.css";
import "./drawing-style.css";
import "./colours.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/fraunces/500.css";
import "maplibre-gl/dist/maplibre-gl.css";
import { AppRoot } from "./AppRoot";
import "./index.css";
import "./floating.css";
import "./phone.css";
import { hydrateStoredColours } from "./lib/colours";
import { hydrateStoredLineStyles } from "./lib/drawingStyle";
import { installPreloadErrorGuard } from "./lib/preloadErrorGuard";
import { initAnalytics } from "./lib/analytics";
import { pagesRedirectTarget } from "./lib/pagesRedirect";

const redirectTarget = pagesRedirectTarget(location, import.meta.env.VITE_PAGES_REDIRECT !== "0");
if (redirectTarget) {
  location.replace(redirectTarget);
} else {
  initAnalytics();
  hydrateStoredLineStyles();
  hydrateStoredColours();
  installPreloadErrorGuard();

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppRoot />
    </StrictMode>,
  );
}
