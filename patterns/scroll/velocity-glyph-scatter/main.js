/**
 * Velocity glyph scatter. Each headline glyph is bolted to a measured grid slot. Scroll
 * velocity charges a shared energy value; every glyph is flung along its own seeded vector
 * in proportion to that energy, and an exponential cool-down lets each letter spring back
 * to its slot as the page settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COOL_DOWN = 0.85;  // seconds; decay constant of the scatter energy
const FLING_GAIN = 0.9;  // viewport-heights of scroll travel that saturate the scatter
const MAX_DIST = 0.2;    // fling distance at full energy, as a fraction of viewport height
const ROTATION = 22;     // degrees a glyph turns at full fling
const RETURN_SPEED = 11; // how fast a glyph chases its flung target and its home slot
// -----------------------------------------------------------------------------------------------

const h1 = document.querySelector('h1');
const vEl = document.querySelector('[data-v]');
const vBar = document.querySelector('[data-vbar]');
const eEl = document.querySelector('[data-e]');
const glyphs = [];
let vw = window.innerWidth;
let vh = window.innerHeight;

let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Split each line into per-glyph inline-block spans so every letter can transform alone.
function split() {
  h1.querySelectorAll('.line').forEach((line) => {
    const words = line.textContent.trim().split(/\s+/);
    line.textContent = '';
    words.forEach((word, index) => {
      if (index) line.append(' ');
      const wrap = document.createElement('span');
      wrap.className = 'w';
      for (const ch of word) {
        const glyph = document.createElement('span');
        glyph.className = 'g';
        glyph.textContent = ch;
        wrap.append(glyph);
        glyphs.push(glyph);
      }
      line.append(wrap);
    });
  });
}

// Measure the grid with transforms cleared, then deal each glyph a fling vector.
function measure() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  for (const glyph of glyphs) glyph.style.transform = 'none';
  for (const glyph of glyphs) {
    const angle = rand() * Math.PI * 2;
    glyph._dx = Math.cos(angle);
    glyph._dy = Math.sin(angle) * 0.7 - 0.18;
    glyph._amp = 0.45 + rand() * 0.55;
    glyph._phase = rand() * Math.PI * 2;
    glyph._ox = 0;
    glyph._oy = 0;
  }
}

let energy = 0;
let shown = 0;
let lastY = window.scrollY;
let lastT = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  const dy = Math.abs(window.scrollY - lastY);
  lastY = window.scrollY;

  const charge = Math.min(1, dy / (vh * FLING_GAIN));
  energy = Math.min(1, Math.max(energy * Math.exp(-dt / COOL_DOWN), charge));
  const velocity = Math.min(1, dy / dt / (vh * 7));
  shown += (velocity - shown) * (1 - Math.exp(-dt * 9));

  const maxD = vh * MAX_DIST;
  const t = now / 1000;
  const follow = 1 - Math.exp(-dt * RETURN_SPEED);
  for (const glyph of glyphs) {
    const jitter = 1 + 0.12 * Math.sin(t * 3.1 + glyph._phase);
    const tx = glyph._dx * maxD * glyph._amp * energy * jitter;
    const ty = glyph._dy * maxD * glyph._amp * energy * jitter;
    glyph._ox += (tx - glyph._ox) * follow;
    glyph._oy += (ty - glyph._oy) * follow;
    const rot = (glyph._ox / maxD) * ROTATION;
    glyph.style.transform =
      'translate(' + glyph._ox.toFixed(2) + 'px,' + glyph._oy.toFixed(2) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
  }

  vEl.textContent = shown.toFixed(2);
  vBar.style.transform = 'scaleX(' + shown.toFixed(3) + ')';
  eEl.textContent = Math.round(energy * 100) + '%';
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  split();
  measure();
  requestAnimationFrame(frame);
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(measure, 160);
});
