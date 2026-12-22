import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    tailwind(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Phantom Charades",
        short_name: "Phantom",
        theme_color: "#080712",
        background_color: "#080712",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: { globPatterns: ["**/*.{html,css,js,woff2,png,svg,json}"] },
    }),
  ],
});
