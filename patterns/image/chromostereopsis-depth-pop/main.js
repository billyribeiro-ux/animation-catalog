/**
 * Chromostereopsis. Neon red and blue geometry on black splits into two perceived
 * depths from wavelength alone — blue advances, red recedes. The pseudoscope switch
 * tweens the balance from +1 through flat to −1, and every element's scale, glow,
 * sharpness and stacking order swaps, so the depth inverts before the eye.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BALANCE = { b: 1 }; // +1 blue forward, 0 flat, -1 red forward
const INVERT_DURATION = 2.0; // seconds the pseudoscope flip takes
const DEPTH_GAIN = 0.18; // scale change at full depth
const GLOW_PX = 30; // shadow blur at the nearest depth
const FAR_BLUR = 2.4; // blur applied to the farthest elements
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('[data-scope]');
const chip = document.querySelector('[data-readout]');

const RED = '#ff2e55';
const BLUE = '#2e9bff';

let W = 1;
let H = 1;
let inverted = false;
let lastChip = '';

const ring = (fx, fy, rf, w, c) => ({ kind: 'ring', fx, fy, rf, w, c });
const diamond = (fx, fy, rf, c) => ({ kind: 'diamond', fx, fy, rf, w: 3, c });

// Hand-set constellation: a concentric hero cluster right of centre, satellites around
// it. The cluster is placed so its outer ring keeps ≥40 px clear of the copy column's
// right edge (x≈490 at 1280×720) at every balance, so the headline and lede always sit
// on solid black; the right edge stays free for the ruler.
const shapes = [
  ring(0.7, 0.47, 0.215, 7, 'blue'),
  ring(0.7, 0.47, 0.33, 10, 'red'),
  ring(0.7, 0.47, 0.42, 3.5, 'blue'),
  ring(0.7, 0.47, 0.42, 3.5, 'red'),
  diamond(0.8, 0.28, 0.047, 'blue'),
  diamond(0.85, 0.66, 0.064, 'red'),
  ring(0.83, 0.75, 0.097, 5, 'red'),
  ring(0.45, 0.72, 0.075, 4, 'blue'),
  ring(0.335, 0.735, 0.105, 6, 'red'),
  diamond(0.52, 0.16, 0.036, 'red'),
  diamond(0.7, 0.1, 0.031, 'blue'),
  ring(0.915, 0.42, 0.05, 3, 'blue'),
  ring(0.24, 0.66, 0.042, 2.5, 'blue'),
  diamond(0.44, 0.86, 0.042, 'red'),
];
const sparks = [
  { fx: 0.14, fy: 0.42, c: 'blue' },
  { fx: 0.56, fy: 0.62, c: 'red' },
  { fx: 0.72, fy: 0.22, c: 'blue' },
  { fx: 0.88, fy: 0.5, c: 'red' },
  { fx: 0.4, fy: 0.8, c: 'blue' },
  { fx: 0.5, fy: 0.3, c: 'red' },
];

function measure() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawShape(s, z) {
  const x = s.fx * W;
  const y = s.fy * H;
  const r = Math.max(5, s.rf * H * (1 + DEPTH_GAIN * z));
  const color = s.c === 'blue' ? BLUE : RED;
  const blur = (FAR_BLUR * (1 - z)) / 2;
  ctx.save();
  if (blur > 0.4) ctx.filter = `blur(${blur.toFixed(1)}px)`;
  if (z > -0.2) {
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW_PX * ((z + 1) / 2);
  }
  ctx.globalAlpha = 0.52 + (0.48 * (z + 1)) / 2;
  ctx.strokeStyle = color;
  ctx.lineWidth = s.w * (1 + 0.25 * z);
  ctx.beginPath();
  if (s.kind === 'ring') {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  } else {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
}

function drawRuler(b) {
  const x = 0.952 * W;
  const y0 = 0.17 * H;
  const y1 = 0.83 * H;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const y = y0 + ((y1 - y0) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 4, y);
    ctx.stroke();
  }
  ctx.font = '600 10px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('NEAR', x, y0 - 12);
  ctx.fillText('FAR', x, y1 + 20);
  ctx.letterSpacing = '0px';

  const marker = (name, color, z, side) => {
    const f = (1 - z) / 2;
    const y = y0 + (y1 - y0) * f;
    const dx = side === 'left' ? -10 : 10;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x + dx, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '600 10px Inter, sans-serif';
    ctx.letterSpacing = '1.5px';
    ctx.fillStyle = color;
    if (side === 'left') {
      ctx.textAlign = 'right';
      ctx.fillText(name, x - 18, y + 3);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(name, x + 18, y + 3);
    }
    ctx.letterSpacing = '0px';
  };
  marker('BLUE', BLUE, b, 'left');
  marker('RED', RED, -b, 'right');
}

function draw() {
  const b = BALANCE.b;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);

  // Painter's order: the farthest depth draws first.
  const items = shapes.map((s) => ({ s, z: (s.c === 'blue' ? 1 : -1) * b }));
  items.sort((p, q) => p.z - q.z);
  for (const { s, z } of items) drawShape(s, z);

  for (const sp of sparks) {
    const color = sp.c === 'blue' ? BLUE : RED;
    const z = (sp.c === 'blue' ? 1 : -1) * b;
    ctx.save();
    ctx.globalAlpha = 0.55 + (0.45 * (z + 1)) / 2;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * ((z + 1) / 2);
    ctx.beginPath();
    ctx.arc(sp.fx * W, sp.fy * H, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawRuler(b);
}

function updateChip() {
  const b = BALANCE.b;
  const mode = Math.abs(b) < 0.2 ? 'FLATTENING' : b > 0 ? 'BLUE ADVANCES' : 'RED ADVANCES';
  const s = `BALANCE ${b >= 0 ? '+' : '−'}${Math.abs(b).toFixed(2)} — ${mode}`;
  if (s !== lastChip) {
    chip.textContent = s;
    lastChip = s;
  }
}

btn.addEventListener('click', () => {
  inverted = !inverted;
  btn.textContent = inverted ? 'Pseudoscope · Restore' : 'Pseudoscope · Invert';
  gsap.to(BALANCE, {
    b: inverted ? -1 : 1,
    duration: INVERT_DURATION,
    ease: 'sine.inOut',
    onUpdate() {
      draw();
      updateChip();
    },
  });
});

window.addEventListener('resize', () => {
  measure();
  draw();
  updateChip();
});

measure();
draw();
updateChip();
document.fonts.ready.then(() => {
  draw();
  updateChip();
});
