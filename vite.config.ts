/**
 * Vite+ configuration for the Motion Catalog SvelteKit application.
 *
 * Why the custom `catalogStaticBridge` plugin exists:
 * The catalog repository stores 5,000+ standalone pattern directories, local vendor ES modules
 * (GSAP, Lenis, Three.js, OGL), and local artwork/fonts at the repository root (`/patterns`,
 * `/assets`, `/vendor`, `/shared`, `/catalog.json`, `/card-size.json`, `/backlog.json`).
 * Serving those paths directly from disk in both `vp dev` and `vp preview` avoids duplicating
 * gigabytes of static assets into `static/` while keeping every iframe and preview image live.
 */
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, type Plugin } from "vite-plus";

const ROOT_DIR = path.resolve(import.meta.dirname);

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".md": "text/markdown; charset=utf-8",
};

const SERVED_PREFIXES = ["/patterns/", "/assets/", "/vendor/", "/shared/"] as const;
const SERVED_EXACT = new Set(["/catalog.json", "/card-size.json", "/backlog.json", "/TODO.md"]);

function createCatalogMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const rawUrl = req.url ?? "/";
    const urlPath = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const isAllowed =
      SERVED_EXACT.has(urlPath) || SERVED_PREFIXES.some((prefix) => urlPath.startsWith(prefix));

    if (!isAllowed) {
      next();
      return;
    }

    const relative = urlPath.replace(/^\/+/, "");
    const candidate = path.resolve(ROOT_DIR, relative);

    // Prevent directory traversal outside the repository root.
    if (!candidate.startsWith(ROOT_DIR + path.sep)) {
      res.statusCode = 403;
      res.end("Forbidden");
      return;
    }

    let filePath = candidate;
    try {
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        next();
        return;
      }
    } catch {
      next();
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME_TYPES[ext] ?? "application/octet-stream");
    res.setHeader("Cache-Control", "public, max-age=300");
    fs.createReadStream(filePath).pipe(res);
  };
}

function catalogStaticBridge(): Plugin {
  return {
    name: "catalog-static-bridge",
    configureServer(server) {
      server.middlewares.use(createCatalogMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createCatalogMiddleware());
    },
  };
}

export default defineConfig({
  plugins: [
    catalogStaticBridge(),
    sveltekit({
      adapter: adapter({
        pages: "build",
        assets: "build",
        fallback: "200.html",
        precompress: false,
        strict: false,
      }),
      prerender: {
        handleHttpError({ path: reqPath, message }) {
          // `/patterns/`, `/assets/`, `/vendor/`, and `/shared/` are bridged from the
          // repository root at runtime rather than duplicated into `static/`.
          if (SERVED_PREFIXES.some((prefix) => reqPath.startsWith(prefix))) {
            return;
          }
          throw new Error(message);
        },
      },
    }),
  ],
});
