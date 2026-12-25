import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { nightTheme } from "./scripts/nightTheme.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
// Icons the Job List shows. The admin, tracker and map load the others.
const firstIcons = /\/icons\/(?:bell|bird|bookmark|briefcase|briefcase-business|cat|coffee|dog|fish|earth|laptop|layout-grid|library|lightbulb|list|lock|mail|map|map-pin|menu|minus|moon|mountain|origami|palette|panels-top-left|plus|rabbit|rocket|search|sliders-horizontal|sprout|squirrel|sun|turtle|user-round|volume-2|volume-x|x)\.js$/;
// Production serves these documents as static files with clean URLs. Keep local dev/preview equivalent.
function guideDocuments(req: IncomingMessage, res: ServerResponse, next: () => void, transform?: (url: string, html: string) => Promise<string>) {
  const route = new URL(req.url ?? "/", "http://localhost").pathname.replace(/\/$/, "");
  if (!/^\/guides(?:\/[a-z0-9-]+)?$/.test(route) && route !== "/sitemap.xml" && route !== "/robots.txt") return next();
  const file = route.startsWith("/guides") ? route + ".html" : route;
  void readFile(new URL("./dist" + file, import.meta.url)).then(async (body) => {
    res.setHeader("Content-Type", file.endsWith(".xml") ? "application/xml; charset=utf-8" : file.endsWith(".txt") ? "text/plain; charset=utf-8" : "text/html; charset=utf-8");
    const content = transform && file.endsWith(".html") ? await transform(req.url ?? route, body.toString()) : body;
    res.end(req.method === "HEAD" ? undefined : content);
  }).catch(() => { res.statusCode = 404; res.end("Guide not found"); });
}
export default defineConfig(({ mode }) => ({
  define: {
    // The linked project has the Other preset in its dashboard settings.
    "import.meta.env.VITE_VERCEL_ENV": JSON.stringify(process.env.VERCEL_ENV ?? process.env.VITE_VERCEL_ENV ?? ""),
  },
  css: { postcss: { plugins: [nightTheme] } },
  plugins: [
    react(),
    {
      name: "ezjobs-static-guides",
      configureServer(server) { server.middlewares.use((req, res, next) => guideDocuments(req, res, next, (url, html) => server.transformIndexHtml(url, html))); },
      configurePreviewServer(server) { server.middlewares.use(guideDocuments); },
    },
    {
      // The logo function runs locally too, so development shows real marks.
      name: "ezjobs-dev-logo",
      configureServer(server) {
        server.middlewares.use("/api/logo", (req, res) => {
          void import("./api/logo.ts").then((m) => m.default(req, res));
        });
        server.middlewares.use((req,res,next) => {
          const route = new URL(req.url ?? "/", "http://localhost").pathname;
          if (route === "/browse-links.json") {
            res.setHeader("Content-Type", "application/json");
            return void import("./shared/siteLinks.ts").then(({ searchGroups }) =>
              res.end(JSON.stringify({ searchGroups, more: [] }))).catch(next);
          }
          if (route === "/directory-app.js") {
            res.setHeader("Content-Type", "text/javascript");
            return res.end('import RefreshRuntime from "/@react-refresh"; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>type=>type; window.__vite_plugin_react_preamble_installed__=true; import("/src/main.tsx");');
          }
          if (!/^\/(?:jobs(?:\/|$)|job\/|jobs-sitemap\.xml$)/.test(route)) return next();
          req.url = "/api/discovery?page=" + encodeURIComponent(route);
          void import("./api/discovery.ts").then(m => m.default(req,res)).catch(next);
        });
        // Billing and admin functions run locally against server-only variables
        // from .env.local (use test-mode Stripe keys there, never live ones).
        Object.assign(process.env, loadEnv(mode, process.cwd(), ""), {
          NODE_ENV: "development",
        });
        for (const name of ["catalogue", "billing", "admin", "stripe-webhook", "map-config", "sources"])
          server.middlewares.use(`/api/${name}`, (req, res) => {
            void import(`./api/${name}.ts`).then((m) => m.default(req, res));
          });
      },
    },
  ],
  build: {
    manifest: true,
    target: "es2022",
    minify: "terser",
    // Ship Lucide's full ISC/MIT notice once with the app, instead of the
    // same short license pointer in every icon chunk.
    terserOptions: { compress: { passes: 2 }, format: {
      comments: /^(?![\s\S]*@license lucide-react)(?:!|[\s\S]*@(?:license|preserve|cc_on)\b)/i,
    } },
    rollupOptions: {
      input: { main: fileURLToPath(new URL("./index.html", import.meta.url)), guideAnalytics: fileURLToPath(new URL("./src/guideAnalytics.tsx", import.meta.url)) },
      output: {
        // Keep small lazy pages (especially password recovery) out of main.
        experimentalMinChunkSize: 2048,
        manualChunks(id) {
          // The Job List downloads its own icons only. check-performance.mjs fails when it needs one from the other group.
          if (id.includes("node_modules/lucide-react/")) return !id.includes("/icons/") || firstIcons.test(id) ? "icons" : "toolIcons";
          if (id.includes("node_modules/posthog-js/")) return "analytics";
          if (id.includes("node_modules/@vercel/analytics/")) return "analytics-vercel";
          // The list uses IconButton and a plain Dialog. Keep the styled
          // buttons and dialog sections with the pages that render them.
          if (/node_modules\/(?:@mui|@emotion|@popperjs)\//.test(id)) {
            if (/\/material\/esm\/(?:Button|DialogActions|DialogContent|DialogTitle|Typography)\//.test(id)) return "dialogControls";
            return /\/material\/esm\/(?:[^/]*Input[^/]*|TextField|Select|NativeSelect|Divider|Form[^/]*|Menu[^/]*|List[^/]*|Snackbar[^/]*)\//.test(id)
              ? "formControls" : "material";
          }
        },
      },
    },
  },
}));
