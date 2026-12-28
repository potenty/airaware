// MapLibre 6 spawns its worker from a URL; Turbopack does not bundle it, so we
// serve the installed version's worker from /public (kept in sync on install).
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre-gl-worker.mjs");
console.log("copied maplibre worker → public/");
