import { defineConfig } from "wxt";
import preact from "@preact/preset-vite";

const apiBase = process.env.POHA_API_BASE || "https://poha.ink";
const apiOrigin = new URL(apiBase).origin;

export default defineConfig({
  srcDir: "src",
  vite: () => ({
    plugins: [preact()],
    define: {
      "import.meta.env.VITE_API_BASE": JSON.stringify(apiBase),
    },
  }),
  manifest: {
    name: "PoHA — Proof of Human Attention",
    version: "0.1.0",
    description: "Badge your messages as typed by hand.",
    permissions: ["storage", "activeTab"],
    host_permissions: [`${apiOrigin}/*`],
    icons: {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png",
    },
  },
});
