import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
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
