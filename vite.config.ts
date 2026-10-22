import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      // The logo function runs locally too, so development shows real marks.
      name: "ezjobs-dev-logo",
      configureServer(server) {
        server.middlewares.use("/api/logo", (req, res) => {
          void import("./api/logo.ts").then((m) => m.default(req, res));
        });
        // Billing and admin functions run locally against server-only variables
        // from .env.local (use test-mode Stripe keys there, never live ones).
        Object.assign(process.env, loadEnv(mode, process.cwd(), ""), {
          NODE_ENV: "development",
        });
        for (const name of ["billing", "admin", "stripe-webhook", "map-config", "sources"])
          server.middlewares.use(`/api/${name}`, (req, res) => {
            void import(`./api/${name}.ts`).then((m) => m.default(req, res));
          });
      },
    },
  ],
  build: {
    target: "es2022",
    minify: "terser",
    terserOptions: { compress: { passes: 2 } },
    rollupOptions: {
      output: {
        manualChunks: {
          material: ["@mui/material", "@emotion/react", "@emotion/styled"],
        },
      },
    },
  },
}));
