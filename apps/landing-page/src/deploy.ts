/**
 * Deploy landing page content to PAGES KV namespace.
 *
 * Renders HTML from source templates, reads static asset files,
 * and writes everything to KV via wrangler CLI.
 *
 * Usage: bun run deploy
 */
import { renderLandingPage } from "./landing-page.js";
import { renderPrivacyPage } from "./privacy-page.js";
import { FAVICON, OG_IMAGE, APPLE_TOUCH_ICON } from "./static-assets.js";
import { execSync } from "child_process";
import { writeFileSync, mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const KV_NAMESPACE_ID = process.env.PAGES_KV_NAMESPACE_ID;
if (!KV_NAMESPACE_ID || !/^[a-f0-9]{32}$/i.test(KV_NAMESPACE_ID)) {
  throw new Error("Set PAGES_KV_NAMESPACE_ID to your Cloudflare PAGES KV namespace ID.");
}

function kvPut(key: string, value: string | Buffer, isFile = false): void {
  if (isFile) {
    const tmp = mkdtempSync(join(tmpdir(), "poha-kv-"));
    const path = join(tmp, "value");
    writeFileSync(path, value);
    execSync(
      `npx wrangler kv key put --namespace-id=${KV_NAMESPACE_ID} "${key}" --path="${path}" --remote`,
      { stdio: "inherit", cwd: import.meta.dirname },
    );
    rmSync(tmp, { recursive: true });
  } else {
    const tmp = mkdtempSync(join(tmpdir(), "poha-kv-"));
    const path = join(tmp, "value");
    writeFileSync(path, value as string, "utf-8");
    execSync(
      `npx wrangler kv key put --namespace-id=${KV_NAMESPACE_ID} "${key}" --path="${path}" --remote`,
      { stdio: "inherit", cwd: import.meta.dirname },
    );
    rmSync(tmp, { recursive: true });
  }
}

console.log("Deploying landing page content to PAGES KV...\n");

// HTML pages
console.log("  page:index");
kvPut("page:index", renderLandingPage());

console.log("  page:privacy");
kvPut("page:privacy", renderPrivacyPage());

// Static assets (base64 → binary)
for (const [key, b64] of Object.entries({
  "asset:favicon.png": FAVICON,
  "asset:apple-touch-icon.png": APPLE_TOUCH_ICON,
  "asset:og-image.png": OG_IMAGE,
})) {
  console.log(`  ${key}`);
  kvPut(key, Buffer.from(b64, "base64"), true);
}

console.log("\nDone. All content deployed to PAGES KV.");

// Sitemap
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://poha.ink/</loc><priority>1.0</priority></url>
  <url><loc>https://poha.ink/privacy</loc><priority>0.5</priority></url>
</urlset>`;
console.log("  page:sitemap");
kvPut("page:sitemap", sitemap);

// robots.txt
const robots = `User-agent: *
Allow: /

Sitemap: https://poha.ink/sitemap.xml`;
console.log("  page:robots");
kvPut("page:robots", robots);
