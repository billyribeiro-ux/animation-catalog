// End-to-end check of the served gallery over HTTP: every pattern listed in catalog.json has a
// folder page, three previews and three thumbs that answer 200 with a non-empty body; the
// index, the data file and the shared files answer; retired ids answer 404.
//   node /tmp/catalog-curate3/sweep3.mjs [port=4174]
import fs from 'node:fs';
const port = process.argv[2] ?? '4174';
const origin = `http://127.0.0.1:${port}`;
const get = async (path) => {
  try {
    const response = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(20_000) });
    const body = await response.arrayBuffer();
    return { status: response.status, bytes: body.byteLength };
  } catch (error) {
    return { status: 0, bytes: 0, error: String(error.message).slice(0, 60) };
  }
};
const started = Date.now();
const data = await get('/catalog.json');
console.log(`catalog.json: ${data.status}, ${data.bytes} bytes`);
const catalog = JSON.parse(await (await fetch(`${origin}/catalog.json`)).text());
const jobs = [];
for (const pattern of catalog) {
  const base = `/patterns/${pattern.id.replace('.', '/')}/`;
  jobs.push([pattern.id, 'page', `${base}`], [pattern.id, 'pattern.json', `${base}pattern.json`]);
  for (let n = 0; n < 3; n++) jobs.push([pattern.id, `preview-${n}`, `${base}preview-${n}.jpg`], [pattern.id, `thumb-${n}`, `${base}thumb-${n}.png`]);
}
for (const path of ['/', '/index.html', '/shared/base.css', '/vendor/gsap/index.js', '/assets/fonts/InterVariable-latin.woff2', '/assets/abstract-01.jpg']) jobs.push(['(shared)', path, path]);
const bad = [];
let done = 0;
const worker = async () => {
  while (jobs.length) {
    const [id, what, path] = jobs.shift();
    const result = await get(path);
    done++;
    const ok = what === 'page' ? result.status === 200 && result.bytes > 200 : result.status === 200 && result.bytes > 0;
    if (!ok) bad.push(`${id} ${what}: ${result.status} ${result.bytes} bytes ${result.error ?? ''}`);
  }
};
await Promise.all(Array.from({ length: 24 }, worker));
const retired = ['ui/checkbox-svg-stroke-draw/', 'canvas/fractal-mandelbrot-zoom/', 'transition/kintsugi-gold-crack-heal/'];
const retiredStates = [];
for (const path of retired) retiredStates.push(`${path} ${(await get(`/patterns/${path}`)).status}`);
console.log(`${done} requests to ${origin} in ${((Date.now() - started) / 1000).toFixed(1)} s for ${catalog.length} patterns: ${bad.length} failures`);
for (const line of bad.slice(0, 40)) console.log(`  ${line}`);
console.log(`retired patterns answer 404: ${retiredStates.join('; ')}`);
process.exit(bad.length ? 1 : 0);
