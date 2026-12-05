/**
 * Banknote guilloche engraving. The headline's glyphs are filled with engraved line work:
 * a lathe-rosette / guilloche field and a micro-lettering strip are generated as canvas
 * patterns and clipped inside the letters with background-clip: text, over a duplicated
 * iridescent ink film that shifts hue as the plate tilts toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT_Y = 13; // deg of rotateY when the pointer reaches the plate edge
const TILT_X = 9; // deg of rotateX when the pointer reaches the plate edge
const LAG = 0.9; // seconds the tilt follows the pointer
const HUE_GAIN = 3.2; // deg of hue shift per deg of rotateY
const IRIS_REST = 0.16; // iridescent film opacity at rest
const IRIS_LIT = 0.95; // iridescent film opacity when the plate is tilted
const INK = 'rgba(17, 56, 38, 0.9)';
const INK_SOFT = 'rgba(17, 56, 38, 0.5)';
// ---------------------------------------------------------------------------------------------

const note = document.querySelector('[data-note]');
const headline = document.querySelector('[data-headline]');
const iris = document.querySelector('[data-iris]');
const rosettes = [...document.querySelectorAll('[data-rosette]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lathe rosettes and a wavy line field, the two families a banknote press actually cycles.
function guilloche() {
  const size = 560;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  for (let k = 0; k < 26; k++) {
    g.beginPath();
    const base = 70 + k * 6.6;
    for (let a = 0; a <= 360; a += 2) {
      const t = (a * Math.PI) / 180;
      const r = base * (1 + 0.16 * Math.sin(5 * t + k * 0.31) + 0.06 * Math.sin(9 * t - k * 0.53));
      const x = size / 2 + Math.cos(t) * r;
      const y = size / 2 + Math.sin(t) * r * 0.94;
      if (a) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.strokeStyle = INK;
    g.lineWidth = k % 5 ? 0.7 : 1.1;
    g.globalAlpha = k % 5 ? 0.5 : 0.8;
    g.stroke();
  }
  g.strokeStyle = INK_SOFT;
  g.lineWidth = 0.65;
  g.globalAlpha = 0.42;
  for (let row = 0; row < 46; row++) {
    g.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const y = row * 12.4 + Math.sin(x * 0.045 + row * 0.55) * 7 + Math.sin(x * 0.013 - row * 0.2) * 5;
      if (x) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  return c.toDataURL('image/png');
}

// Security microlettering: a line of text set far too small to read, repeating as a texture.
function microtext() {
  const w = 480;
  const h = 26;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const line = 'MERIDIAN · RESERVE · SECURE PRINT · GUILLOCHE ·';
  g.font = '600 8px "Inter Var", sans-serif';
  const step = g.measureText(line).width + 6;
  g.fillStyle = INK;
  g.globalAlpha = 0.85;
  g.textBaseline = 'middle';
  for (let row = 0; row < 2; row++) {
    for (let x = (row ? -step / 2 : 0); x < w + step; x += step) g.fillText(line, x, row ? 19 : 7);
  }
  return c.toDataURL('image/png');
}

document.fonts.ready.then(() => {
  const guillocheURL = guilloche();
  headline.style.backgroundImage = `url(${guillocheURL}), url(${microtext()})`;
  rosettes.forEach((r) => {
    r.style.backgroundImage = `url(${guillocheURL})`;
  });
});

const IRIDESCENT =
  'linear-gradient(105deg, rgba(255,255,255,0) 16%, rgba(255,199,112,0.78) 31%, rgba(255,108,198,0.72) 45%, rgba(122,197,255,0.78) 58%, rgba(151,255,214,0.68) 71%, rgba(255,255,255,0) 85%)';
iris.style.backgroundImage = IRIDESCENT;
iris.style.backgroundSize = '320% 100%';

if (!reduced) {
  const tilt = { x: 0, y: 0 };
  const apply = () => {
    note.style.transform = `rotateX(${(-tilt.y).toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`;
    const lift = Math.min(1, Math.hypot(tilt.x, tilt.y * 1.4) / TILT_Y);
    iris.style.opacity = (IRIS_REST + (IRIS_LIT - IRIS_REST) * lift).toFixed(3);
    iris.style.filter = `hue-rotate(${(tilt.x * HUE_GAIN).toFixed(1)}deg) saturate(${(1 + lift * 0.5).toFixed(2)})`;
    iris.style.backgroundPosition = `${(50 + tilt.x * 3.2).toFixed(1)}% 50%`;
  };
  const retarget = (clientX, clientY) => {
    const box = note.getBoundingClientRect();
    const nx = gsap.utils.clamp(-1, 1, ((clientX - box.left) / box.width - 0.5) * 2);
    const ny = gsap.utils.clamp(-1, 1, ((clientY - box.top) / box.height - 0.5) * 2);
    gsap.to(tilt, { x: nx * TILT_Y, y: ny * TILT_X, duration: LAG, ease: 'power3.out', overwrite: true, onUpdate: apply });
  };
  window.addEventListener('pointermove', (event) => retarget(event.clientX, event.clientY));
  note.addEventListener('pointerleave', () => {
    gsap.to(tilt, { x: 0, y: 0, duration: LAG + 0.3, ease: 'power3.out', overwrite: true, onUpdate: apply });
  });
  apply();
}
