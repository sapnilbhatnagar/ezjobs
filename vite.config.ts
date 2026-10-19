import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
    {
      // The logo function runs locally too, so development shows real marks.
      name: "ezjobs-dev-logo",
      configureServer(server) {
        server.middlewares.use("/api/logo", (req, res) => {
          void import("./api/logo.ts").then((m) => m.default(req, res));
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
});
