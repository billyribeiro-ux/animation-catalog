/**
 * Wave-fill vessel. Scroll progress sets the liquid level inside a clipped SVG
 * carafe; every frame rebuilds the surface as a sine wave whose phase keeps
 * advancing, so the fill reads as liquid. Bubbles rise under the surface and the
 * side ticks light up as the level passes them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST = 0.06; // level the vessel keeps even at the top of the page
const LEVEL_BOTTOM = 348; // svg y of the cavity floor
const LEVEL_TOP = 104; // svg y when the vessel is full
const WAVE_AMPLITUDE = 7; // px the surface swings
const WAVE_SPEED = 1.5; // radians per second of the undulation
const WAVE_LENGTH = 0.055; // spatial frequency: radians per px across the surface
const WAVE_X0 = 60; // left end of the wave
const WAVE_X1 = 260; // right end of the wave
const WAVE_SEGMENTS = 26; // points sampled along the surface
// ---------------------------------------------------------------------------------------------

const pct = document.querySelector('[data-pct]');
const liquid = document.querySelector('[data-liquid]');
const crest = document.querySelector('[data-crest]');
const marks = [...document.querySelectorAll('.mark')];
const bubbles = [...document.querySelectorAll('.bub')].map((el) => ({
  el,
  x: +el.dataset.x,
  v: +el.dataset.v,
  o: +el.dataset.o,
}));

let phase = Math.PI * 0.7;
let last = performance.now();
let lastShown = -1;

const levelAt = (level) => LEVEL_BOTTOM + (LEVEL_TOP - LEVEL_BOTTOM) * level;

function surface(top, close) {
  let d = `M ${WAVE_X0} ${top.toFixed(1)}`;
  for (let i = 1; i <= WAVE_SEGMENTS; i++) {
    const x = WAVE_X0 + ((WAVE_X1 - WAVE_X0) * i) / WAVE_SEGMENTS;
    const y = top + WAVE_AMPLITUDE * Math.sin(x * WAVE_LENGTH + phase);
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  if (close) d += ` L ${WAVE_X1} ${LEVEL_BOTTOM + 50} L ${WAVE_X0} ${LEVEL_BOTTOM + 50} Z`;
  return d;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  phase += dt * WAVE_SPEED;

  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  const level = REST + (1 - REST) * p;
  const top = levelAt(level);

  liquid.setAttribute('d', surface(top, true));
  crest.setAttribute('d', surface(top, false));

  const shown = Math.round(level * 100);
  if (shown !== lastShown) {
    lastShown = shown;
    pct.textContent = `${String(shown).padStart(3, '0')}%`;
    marks.forEach((m) => m.classList.toggle('on', level >= +m.dataset.f));
  }

  const span = Math.max(8, top - LEVEL_BOTTOM - 14);
  const t = now / 1000;
  bubbles.forEach((b) => {
    const y = LEVEL_BOTTOM - 4 - ((t * b.v + b.o * span) % span);
    b.el.setAttribute('cy', y.toFixed(1));
    b.el.setAttribute('opacity', level > 0.16 ? '1' : '0');
  });

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
