/**
 * Progress minimap. A corner panel renders the document as thumbnail strips — one per
 * block, height-proportional, colour-coded by type — with a viewport rectangle tracking the
 * live scroll position. Clicking or dragging the map jumps the page to that spot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_GAP = 1; // pixels between thumbnail strips
// -----------------------------------------------------------------------------------------------

const map = document.querySelector('[data-map]');
const body = map.querySelector('[data-body]');
const vp = map.querySelector('[data-vp]');
const pct = map.querySelector('[data-pct]');
const doc = document.querySelector('[data-doc]');
const COLORS = {
  h1: '#17140f',
  h2: '#2f6df6',
  p: '#d6d2c6',
  pre: '#262a33',
  ul: '#c3bfae',
  figure: 'url(/assets/abstract-02.jpg) center/cover',
  colophon: '#e3dfd3',
};
let strips = [];

function build() {
  for (const strip of strips) strip.remove();
  strips = [];
  const docH = Math.max(1, document.documentElement.scrollHeight);
  const mapH = body.clientHeight;
  if (mapH <= 0) return;
  const blocks = document.querySelectorAll(
    '.doc h1, .doc h2, .doc p, .doc pre, .doc ul, .doc figure, .doc .colophon'
  );
  for (const el of blocks) {
    const rect = el.getBoundingClientRect();
    const top = ((rect.top + window.scrollY) / docH) * mapH;
    if (top >= mapH) break;
    const height = Math.min(Math.max(3, (el.offsetHeight / docH) * mapH - STRIP_GAP), mapH - top);
    const strip = document.createElement('div');
    strip.className = 'strip';
    strip.style.top = top.toFixed(1) + 'px';
    strip.style.height = height.toFixed(1) + 'px';
    strip.style.background = COLORS[el.classList.contains('colophon') ? 'colophon' : el.tagName.toLowerCase()];
    body.append(strip);
    strips.push(strip);
  }
  update();
}

function update() {
  const docH = Math.max(1, document.documentElement.scrollHeight);
  const mapH = body.clientHeight;
  if (mapH <= 0) return;
  const top = Math.min(mapH, (window.scrollY / docH) * mapH);
  const height = Math.max(10, Math.min(mapH - top, (window.innerHeight / docH) * mapH));
  vp.style.top = top.toFixed(1) + 'px';
  vp.style.height = height.toFixed(1) + 'px';
  const range = Math.max(1, docH - window.innerHeight);
  pct.textContent = Math.round((window.scrollY / range) * 100) + '%';
}

let queued = false;
window.addEventListener(
  'scroll',
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  },
  { passive: true }
);

// Press or drag the map to jump the page.
let dragging = false;
function jump(clientY) {
  const rect = body.getBoundingClientRect();
  const frac = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  const docH = document.documentElement.scrollHeight;
  window.scrollTo(0, frac * (docH - window.innerHeight));
}
map.addEventListener('pointerdown', (e) => {
  dragging = true;
  map.setPointerCapture(e.pointerId);
  jump(e.clientY);
});
map.addEventListener('pointermove', (e) => {
  if (dragging) jump(e.clientY);
});
map.addEventListener('pointerup', () => {
  dragging = false;
});
map.addEventListener('pointercancel', () => {
  dragging = false;
});

let timer = 0;
function rebuild() {
  window.clearTimeout(timer);
  timer = window.setTimeout(build, 140);
}
new ResizeObserver(rebuild).observe(doc);
window.addEventListener('load', rebuild);
document.fonts.ready.then(build);
