// Shared helpers for the catalog tools: dependency loading, a static server with byte
// ranges, pattern discovery, and a cross-process browser launch lock.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const depsRequire = createRequire(path.join(ROOT, 'tools', 'node_modules', 'package.json'));
const modules = new Map();
/** Loads a tooling dependency: CommonJS require first (playwright, pngjs), ESM import otherwise (pixelmatch). */
export const load = (name) => {
  if (!modules.has(name)) {
    modules.set(name, (async () => {
      try {
        return depsRequire(name);
      } catch {
        const namespace = await import(pathToFileURL(depsRequire.resolve(name)).href);
        return namespace.default ?? namespace;
      }
    })());
  }
  return modules.get(name);
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.glb': 'model/gltf-binary',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

/** Static server for the catalog root. Serves byte ranges so video scrubbing works. */
export function startServer({ port = 0, root = ROOT } = {}) {
  const rootReal = fs.realpathSync(root);
  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    let file = path.resolve(rootReal, '.' + pathname);
    if (file !== rootReal && !file.startsWith(rootReal + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    } catch {
      res.writeHead(404).end('Not found');
      return;
    }
    let stat;
    try {
      stat = fs.statSync(file);
      if (!stat.isFile()) throw new Error('not a file');
    } catch {
      res.writeHead(404).end('Not found');
      return;
    }
    const headers = {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start <= end) {
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
        fs.createReadStream(file, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        origin: `http://127.0.0.1:${address.port}`,
        port: address.port,
        close: () => new Promise((done) => {
          server.closeAllConnections?.();
          server.close(done);
        }),
      });
    });
  });
}

export const CATEGORIES = ['scroll', 'text', 'image', 'gl', 'transition', 'ui', 'pointer', 'canvas'];
export const LIBS = ['gsap', 'ScrollTrigger', 'ScrollSmoother', 'SplitText', 'Flip', 'DrawSVG', 'ScrambleText', 'TextPlugin', 'Draggable', 'InertiaPlugin', 'MorphSVG', 'MotionPath', 'CustomEase', 'Observer', 'Physics2D', 'lenis', 'three', 'ogl', 'css'];
export const INTERACTIONS = ['scroll', 'time', 'hover', 'click', 'drag', 'type'];

const alwaysArray = (value) => (Array.isArray(value) ? value : []);

/** Every pattern directory that has a pattern.json, optionally narrowed by id, category or substring. */
export function listPatterns(filter = '') {
  const dir = path.join(ROOT, 'patterns');
  const out = [];
  for (const category of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
    if (!category.isDirectory()) continue;
    for (const entry of fs.readdirSync(path.join(dir, category.name), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(dir, category.name, entry.name, 'pattern.json');
      if (!fs.existsSync(file)) continue;
      const id = `${category.name}.${entry.name}`;
      if (filter && filter !== 'all' && filter !== id && filter !== category.name && !id.includes(filter)) continue;
      let data;
      try {
        data = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (error) {
        data = { invalid: error.message };
      }
      out.push({
        ...data,
        id,
        category: category.name,
        name: entry.name,
        dir: `patterns/${category.name}/${entry.name}`,
        file,
      });
    }
  }
  out.sort((a, b) => a.id.localeCompare(b.id));
  // An argument that is exactly one pattern's id selects only that pattern: `text.marquee`
  // must not also pick up `text.marquee-velocity`, which may belong to another author.
  if (filter && filter !== 'all') {
    const exact = out.filter((pattern) => pattern.id === filter);
    if (exact.length) return exact;
  }
  return out;
}

/** Structural problems in a pattern.json; an empty list means it is catalog-ready. */
export function patternProblems(pattern) {
  const problems = [];
  if (pattern.invalid) return [`pattern.json is not valid JSON: ${pattern.invalid}`];
  if (typeof pattern.summary !== 'string' || pattern.summary.trim().length < 20) problems.push('summary must describe the effect in at least 20 characters');
  if (!alwaysArray(pattern.tags).length || !alwaysArray(pattern.tags).every((tag) => typeof tag === 'string' && tag.trim())) problems.push('tags must list at least one string');
  const libs = alwaysArray(pattern.libs);
  if (!libs.length || !libs.every((lib) => LIBS.includes(lib))) problems.push(`libs must be chosen from ${LIBS.join(', ')}`);
  if (!INTERACTIONS.includes(pattern.interaction ?? 'scroll')) problems.push(`interaction must be one of ${INTERACTIONS.join(', ')}`);
  if (['hover', 'click', 'drag', 'type'].includes(pattern.interaction) && typeof pattern.target !== 'string') problems.push('hover/click/drag/type patterns need a target selector');
  if (pattern.interaction === 'type' && (typeof pattern.text !== 'string' || !pattern.text.length)) problems.push('type patterns need a non-empty "text" to type');
  if (!alwaysArray(pattern.knobs).every((knob) => knob && typeof knob.name === 'string' && typeof knob.description === 'string')) problems.push('knobs must be objects with name and description');
  if (!fs.existsSync(path.join(ROOT, pattern.dir, 'index.html'))) problems.push('index.html is missing');
  for (const file of alwaysArray(pattern.files)) {
    if (!fs.existsSync(path.join(ROOT, pattern.dir, file))) problems.push(`listed file does not exist: ${file}`);
  }
  if (!CATEGORIES.includes(pattern.category)) problems.push(`category must be one of ${CATEGORIES.join(', ')}`);
  return problems;
}

const LOCK = path.join(os.tmpdir(), 'animation-catalog.chrome-launch.lock');
const releaseLock = () => {
  try {
    fs.rmdirSync(LOCK);
  } catch {}
};
process.once('exit', releaseLock);

/**
 * Several authors may verify at once. macOS fails Chrome launches that race for the same
 * Mach port, so launches take a short-lived lock and release it once the browser is up.
 */
export async function launchChromium(chromium, options) {
  const deadline = Date.now() + 90_000;
  for (;;) {
    try {
      fs.mkdirSync(LOCK);
      break;
    } catch {
      try {
        if (Date.now() - fs.statSync(LOCK).mtimeMs > 30_000) {
          fs.rmdirSync(LOCK);
          continue;
        }
      } catch {}
      if (Date.now() > deadline) throw new Error('Timed out waiting for the Chrome launch lock');
      await sleep(80 + Math.random() * 240);
    }
  }
  try {
    const chromeApp = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    const launchOptions = { ...options };
    if (!launchOptions.executablePath) {
      if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
        launchOptions.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
      } else if (fs.existsSync(chromeApp)) {
        launchOptions.executablePath = chromeApp;
      }
    }
    const browser = await chromium.launch(launchOptions);
    // Hold the lock briefly past the launch so the next launcher does not race the port setup.
    await sleep(1200);
    return browser;
  } finally {
    releaseLock();
  }
}

// The gate renders with the machine's GPU when Metal can give it one. Measured on 18 patterns,
// twice each way (2026-12-12): the verdicts were the same, a frame cost about 150 ms to capture
// instead of up to 7 s in SwiftShader software rendering, so the stills land within about 0.2 s
// of their planned moments instead of seconds late, and a run used 0.4 cores instead of 6.4.
// Metal is macOS only: GATE_RENDERER=software forces SwiftShader, for a machine without a GPU
// or to reproduce an old still.
export const BROWSER_ARGS = process.env.GATE_RENDERER === 'software'
  ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars']
  : ['--enable-unsafe-swiftshader', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'];
