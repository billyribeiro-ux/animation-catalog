/**
 * Thermochromic ink. The pointer is a warm fingertip: letterforms inside its radius
 * develop from ghost-pale to warm brown to full black at body-heat speed, and cool back
 * over about two seconds. Character colours are driven from a rAF loop, so the ink keeps
 * fading between pointer moves and a moved-on fingertip leaves a cooling trail behind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 150;    // px reach of the warm fingertip
const DEVELOP = 0.22;  // seconds to reach full darkness under the pointer
const COOL = 1.8;      // seconds for developed ink to fade back
const COLD = [233, 220, 192]; // ghost ink
const WARM = [176, 97, 44];   // mid-development
const DARK = [28, 18, 8];     // fully developed
const BODY_TEMP = 21.0;
const HOT_TEMP = 34.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const halo = document.querySelector('[data-halo]');
const tempEl = document.querySelector('[data-temp]');
const inkEl = document.querySelector('[data-ink]');

const chars = [];
(function split() {
  const text = inkEl.textContent;
  inkEl.textContent = '';
  for (const word of text.split(' ')) {
    if (!word) continue;
    // Words are wrapped so the line only ever breaks at a space, never inside a word.
    const w = document.createElement('span');
    w.className = 'w';
    for (const ch of word) {
      const s = document.createElement('span');
      s.className = 'c';
      s.textContent = ch;
      w.appendChild(s);
      chars.push({ el: s, heat: 0, x: 0, y: 0, shown: -1 });
    }
    inkEl.appendChild(w);
    inkEl.appendChild(document.createTextNode(' '));
  }
})();

function measure() {
  const base = hero.getBoundingClientRect();
  for (const c of chars) {
    const r = c.el.getBoundingClientRect();
    c.x = r.left - base.left + r.width / 2;
    c.y = r.top - base.top + r.height / 2;
  }
}
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
window.addEventListener('scroll', measure, { passive: true });

let px = -1e5;
let py = -1e5;
let hx = -1e5;
let hy = -1e5;
let haloOn = false;
hero.addEventListener('pointermove', (e) => {
  const base = hero.getBoundingClientRect();
  px = e.clientX - base.left;
  py = e.clientY - base.top;
  haloOn = true;
});
hero.addEventListener('pointerleave', () => {
  haloOn = false;
});

function colour(heat) {
  const a = Math.min(1, heat * 2);
  const b = Math.max(0, heat * 2 - 1);
  const r = (COLD[0] + (WARM[0] - COLD[0]) * a) * (1 - b) + DARK[0] * b;
  const g = (COLD[1] + (WARM[1] - COLD[1]) * a) * (1 - b) + DARK[1] * b;
  const bl = (COLD[2] + (WARM[2] - COLD[2]) * a) * (1 - b) + DARK[2] * b;
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(bl) + ')';
}

let lastT = performance.now();
let shownTemp = -1;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  let peak = 0;
  for (const c of chars) {
    const dx = c.x - px;
    const dy = c.y - py;
    const influence = Math.exp(-((dx * dx + dy * dy) / (RADIUS * RADIUS)));
    const rate = 1 - Math.exp(-dt / (influence > c.heat ? DEVELOP : COOL));
    c.heat += (influence - c.heat) * rate;
    if (c.heat > peak) peak = c.heat;
    const bucket = Math.round(c.heat * 48);
    if (bucket !== c.shown) {
      c.shown = bucket;
      const h = bucket / 48;
      c.el.style.color = h <= 0.01 ? '' : colour(h);
      c.el.style.textShadow =
        h > 0.12 ? '0 0 ' + (h * 26).toFixed(1) + 'px rgba(176,97,44,' + (h * 0.35).toFixed(2) + ')' : '';
    }
  }
  // the warm halo drifts after the fingertip
  const k = Math.min(1, dt * 8);
  hx += (px - hx) * k;
  hy += (py - hy) * k;
  halo.style.opacity = haloOn ? '1' : '0';
  halo.style.transform = 'translate(' + hx.toFixed(1) + 'px,' + hy.toFixed(1) + 'px)';
  const temp = BODY_TEMP + (HOT_TEMP - BODY_TEMP) * peak;
  const shown = Math.round(temp * 2) / 2;
  if (shown !== shownTemp) {
    shownTemp = shown;
    tempEl.textContent = shown.toFixed(1) + '°C';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
