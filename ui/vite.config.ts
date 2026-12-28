import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  base: "/admin/",
  build: {
    outDir: "../admin",
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
});
