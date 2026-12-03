/**
 * Magnetic kerning pull: characters in a centered display headline compress horizontally and
 * lean inward toward a traveling focal point sweeping smoothly along the baseline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_PERIOD = 3.6; // seconds for one full left-right-left sweep
const PULL_PX = 22; // maximum horizontal pull toward the focal point
const LEAN_DEG = 16; // maximum skew lean angle in degrees
const FIELD_RADIUS = 190; // influence radius in pixels
const WARMUP = 0.0; // initial sweep offset in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const wrap = document.querySelector('[data-wrap]');
const headline = document.querySelector('[data-headline]');
const focalEl = document.querySelector('[data-focal]');
const axisEl = document.querySelector('[data-axis]');

const text = headline.textContent.trim();
headline.textContent = '';

const glyphs = [...text].map((ch) => {
  const span = document.createElement('span');
  span.className = 'glyph';
  span.textContent = ch === ' ' ? '\u00A0' : ch;
  headline.appendChild(span);
  return { el: span, cx: 0 };
});

let wrapLeft = 0;
let wrapWidth = 1;
let pointerActive = false;
let pointerX = 0;
let smoothFocus = 0.25;

function measure() {
  const rect = wrap.getBoundingClientRect();
  wrapLeft = rect.left;
  wrapWidth = Math.max(1, rect.width);
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    g.el.style.transform = 'none';
    const r = g.el.getBoundingClientRect();
    g.cx = r.left - wrapLeft + r.width * 0.5;
  }
}

hero.addEventListener('pointermove', (event) => {
  pointerActive = true;
  pointerX = Math.max(0, Math.min(1, (event.clientX - wrapLeft) / wrapWidth));
});
hero.addEventListener('pointerleave', () => {
  pointerActive = false;
});
window.addEventListener('resize', measure);

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const autoNorm = 0.5 - 0.44 * Math.cos((elapsed / SWEEP_PERIOD) * Math.PI * 2);
  const targetNorm = pointerActive ? pointerX : autoNorm;
  smoothFocus += (targetNorm - smoothFocus) * (pointerActive ? 0.14 : 1);

  const focusPx = smoothFocus * wrapWidth;
  focalEl.style.transform = `translate3d(${focusPx.toFixed(1)}px, 0, 0)`;
  axisEl.textContent = ((smoothFocus * 2 - 1) * 100).toFixed(0).padStart(3, ' ') + '%';

  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    const dist = g.cx - focusPx;
    const norm = dist / FIELD_RADIUS;
    const gaussian = Math.exp(-(norm ** 2));

    // Odd Gaussian derivative pulls left glyphs right and right glyphs left without overlap.
    const pull = -norm * gaussian * PULL_PX;
    const lean = norm * gaussian * LEAN_DEG;
    const scaleY = 1 + gaussian * 0.1;
    const weight = Math.round(320 + gaussian * 520);
    const width = Math.round(104 - gaussian * 16);

    g.el.style.transform = `translate3d(${pull.toFixed(2)}px, ${(-gaussian * 6).toFixed(2)}px, 0) skewX(${lean.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
    g.el.style.fontVariationSettings = `'wght' ${weight}, 'wdth' ${width}`;
    g.el.style.color = gaussian > 0.45
      ? `rgb(${Math.round(243 - (gaussian - 0.45) * 28)}, ${Math.round(238 - (gaussian - 0.45) * 95)}, ${Math.round(229 - (gaussian - 0.45) * 220)})`
      : '#f3eee5';
  }

  requestAnimationFrame(render);
}

document.fonts.ready.then(() => {
  measure();
  render(origin);
  requestAnimationFrame(render);
});
