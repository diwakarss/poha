/**
 * Deploy built blog HTML to PAGES KV namespace.
 * Walks _site/ and uploads each file with the /blog/ prefix as the key.
 */
import { execSync } from "child_process";
import { readdirSync, readFileSync, statSync, writeFileSync, mkdtempSync, rmSync } from "fs";
import { join, relative, extname } from "path";
import { tmpdir } from "os";

const KV_NAMESPACE_ID = process.env.PAGES_KV_NAMESPACE_ID;
if (!KV_NAMESPACE_ID || !/^[a-f0-9]{32}$/i.test(KV_NAMESPACE_ID)) {
  throw new Error("Set PAGES_KV_NAMESPACE_ID to your Cloudflare PAGES KV namespace ID.");
}
const SITE_DIR = "_site";
const KEY_PREFIX = "page:blog";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html;charset=utf-8",
  ".xml": "application/xml",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".css": "text/css",
  ".js": "application/javascript",
};

function walkDir(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...walkDir(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function kvPut(key: string, filePath: string): void {
  execSync(
    `npx wrangler kv key put --namespace-id=${KV_NAMESPACE_ID} "${key}" --path="${filePath}" --remote`,
    { stdio: "inherit", cwd: import.meta.dirname },
  );
}

console.log("Deploying blog to PAGES KV...\n");

const files = walkDir(SITE_DIR);
for (const file of files) {
  const rel = relative(SITE_DIR, file);
  // Map _site/index.html -> page:blog:index
  // Map _site/my-post/index.html -> page:blog:my-post/index
  // Map _site/admin/index.html -> page:blog:admin/index
  // Map _site/feed.xml -> page:blog:feed.xml

  let key: string;
  if (rel === "index.html") {
    key = `${KEY_PREFIX}:index`;
  } else if (rel.endsWith("/index.html")) {
    key = `${KEY_PREFIX}:${rel.replace(/\/index\.html$/, "")}`;
  } else {
    key = `${KEY_PREFIX}:${rel}`;
  }

  console.log(`  ${key} <- ${rel}`);
  kvPut(key, file);
}

console.log("\nDone. Blog deployed to PAGES KV.");
