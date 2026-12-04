/**
 * Elliptical orbit type. Every glyph sits at a fixed angular offset around an ellipse and
 * all glyphs share one advancing angle; x, y, scale, opacity and paint order are the flat
 * projection of that shared orbit, which reads as 3D depth without a single 3D transform.
 * The focal sphere sits at z-index 74, so glyphs in the lower half of the ellipse pass in
 * front of it and glyphs in the upper half pass behind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLYPHS = 'ORBIT · TYPE · KEPLER · ';
const PERIOD = 13; // seconds per full revolution of the ring
const RX_SHARE = 0.38; // orbit radius as a share of the stage width
const RY_SHARE = 0.235; // orbit radius as a share of the stage height
const PLANET_SHARE = 0.31; // focal sphere diameter as a share of the stage height
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const path = document.querySelector('.path');
const planet = document.querySelector('.planet');

const letters = [...GLYPHS]
  .filter((glyph) => glyph !== ' ')
  .map((glyph) => {
    const el = document.createElement('span');
    el.className = 'char';
    el.textContent = glyph;
    stage.appendChild(el);
    return el;
  });
const N = letters.length;

let rx = 0;
let ry = 0;

function layout() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  rx = width * RX_SHARE;
  ry = height * RY_SHARE;
  path.style.width = `${Math.round(rx * 2)}px`;
  path.style.height = `${Math.round(ry * 2)}px`;
  const diameter = Math.round(height * PLANET_SHARE);
  planet.style.width = `${diameter}px`;
  planet.style.height = `${diameter}px`;
}

function frame(now) {
  const t = now / 1000;
  for (let index = 0; index < N; index++) {
    const angle = t * (TAU / PERIOD) + (index / N) * TAU;
    const x = Math.cos(angle) * rx;
    const y = Math.sin(angle) * ry;
    const depth = (Math.sin(angle) + 1) / 2; // 0 far top of the ellipse, 1 near bottom
    const scale = 0.55 + 0.6 * depth;
    const letter = letters[index];
    letter.style.opacity = (0.14 + 0.86 * depth ** 1.6).toFixed(3);
    letter.style.zIndex = String(50 + Math.round(depth * 49));
    letter.style.transform =
      `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
