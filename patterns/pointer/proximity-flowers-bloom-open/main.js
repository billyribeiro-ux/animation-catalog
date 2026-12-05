/**
 * Proximity bloom.
 *
 * Six flowers stand in a drawn bed, each with an inner and outer ring of eight petals.
 * A flower's bloom value is a smoothstep of its distance to the pointer; each petal opens
 * on its own slice of that value, so the bud unfurls petal by petal and closes again when
 * the hand wanders away. Stems sway gently so the bed never sits still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOOM_REACH = 340; // px of the blooming field around the pointer
const CHASE = 7; // how fast bloom chases its goal (1/s)
const PETALS = 8; // petals per ring
const SWAY = 6; // px of idle head sway
const FLOWERS = [
  { fx: 0.3, fy: 0.66, r: 46, phase: 0.8, closed: [168, 84, 109], open: [240, 183, 200], name: 'A. rosea' },
  { fx: 0.42, fy: 0.36, r: 36, phase: 1.9, closed: [186, 96, 82], open: [242, 196, 170], name: 'S. vulgaris' },
  { fx: 0.6, fy: 0.5, r: 52, phase: 2.8, closed: [157, 82, 128], open: [236, 176, 214], name: 'P. lactiflora' },
  { fx: 0.76, fy: 0.34, r: 34, phase: 3.6, closed: [190, 120, 70], open: [244, 206, 158], name: 'L. candidum' },
  { fx: 0.88, fy: 0.58, r: 40, phase: 4.4, closed: [172, 88, 96], open: [240, 178, 186], name: 'R. gallica' },
  { fx: 0.12, fy: 0.6, r: 38, phase: 5.2, closed: [150, 96, 150], open: [226, 182, 232], name: 'H. fulva' },
];
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let bg = null;

const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(
    a[2] + (b[2] - a[2]) * t
  )})`;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const flowers = FLOWERS.map((f) => ({ ...f, hx: 0, hy: 0, bloom: 0 }));

function drawBed() {
  bg = document.createElement('canvas');
  bg.width = Math.round(w * DPR);
  bg.height = Math.round(h * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#f5f1e4';
  g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.2, h * 0.1, 0, w * 0.2, h * 0.1, Math.max(w, h) * 0.9);
  sun.addColorStop(0, 'rgba(255, 244, 210, 0.85)');
  sun.addColorStop(1, 'rgba(255, 244, 210, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y0 = h - rnd() * h * 0.16;
    const len = 26 + rnd() * 46;
    const lean = (rnd() - 0.5) * 26;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(112, 138, 84, 0.4)' : 'rgba(88, 112, 66, 0.34)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + lean * 0.3, y0 - len * 0.6, x + lean, y0 - len);
    g.stroke();
  }
}

function resize() {
  w = Math.max(1, field.clientWidth);
  h = Math.max(1, field.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const f of flowers) {
    f.hx = f.fx * w;
    f.hy = f.fy * h;
  }
  drawBed();
}
new ResizeObserver(resize).observe(field);
resize();

let px = 0;
let py = 0;
let pointerSeen = false;
window.addEventListener('pointermove', (event) => {
  pointerSeen = true;
  px = event.clientX;
  py = event.clientY;
});
if (!pointerSeen) {
  px = w / 2;
  py = h / 2;
}

function drawPetal(x, y, ang, len, wid, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.72, -len * 0.85, 0, -len);
  ctx.bezierCurveTo(-wid * 0.72, -len * 0.85, -wid, -len * 0.3, 0, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 46, 66, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = now / 1000;

  for (const f of flowers) {
    const d = Math.hypot(px - f.hx, py - f.hy);
    const fall = Math.max(0, 1 - d / BLOOM_REACH);
    const goal = fall * fall * (3 - 2 * fall);
    f.bloom += (goal - f.bloom) * Math.min(1, dt * CHASE);
  }

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bg, 0, 0, w, h);

  ctx.lineCap = 'round';
  for (const f of flowers) {
    const hx = f.hx + Math.sin(t * 0.8 + f.phase * 2) * SWAY;
    const hy = f.hy + Math.sin(t * 1.1 + f.phase) * 3;

    ctx.strokeStyle = 'rgba(95, 125, 76, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(f.hx, h + 4);
    ctx.quadraticCurveTo((f.hx + hx) / 2 + (hx - f.hx) * 1.4, h * 0.55, hx, hy);
    ctx.stroke();

    ctx.save();
    ctx.translate((f.hx + hx) / 2 + (hx - f.hx) * 0.9, h * 0.62);
    ctx.rotate(-0.9 + Math.sin(t * 0.9 + f.phase) * 0.06);
    ctx.fillStyle = 'rgba(106, 138, 85, 0.9)';
    ctx.beginPath();
    ctx.ellipse(14, 0, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = 0; i < PETALS; i++) {
      const delay = (i / PETALS) * 0.55;
      const bi = clamp01(f.bloom * 1.55 - delay);
      const ang0 = -Math.PI / 2 + (i - (PETALS - 1) / 2) * 0.16;
      const ang1 = f.phase + (i * Math.PI * 2) / PETALS;
      drawPetal(
        hx,
        hy,
        ang0 + (ang1 - ang0) * bi,
        f.r * (1.28 - 0.24 * bi),
        f.r * (0.3 + 0.26 * bi),
        mix(f.closed, f.open, bi)
      );
    }
    for (let i = 0; i < PETALS; i++) {
      const delay = 0.16 + (i / PETALS) * 0.55;
      const bi = clamp01(f.bloom * 1.55 - delay);
      const ang0 = -Math.PI / 2 + (i - (PETALS - 1) / 2) * 0.13;
      const ang1 = f.phase + 0.4 + ((i + 0.5) * Math.PI * 2) / PETALS;
      drawPetal(
        hx,
        hy,
        ang0 + (ang1 - ang0) * bi,
        f.r * 0.6 * (1.28 - 0.24 * bi),
        f.r * 0.6 * (0.3 + 0.26 * bi),
        mix(f.closed, f.open, bi)
      );
    }

    const cd = f.r * (0.15 + 0.07 * f.bloom);
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath();
    ctx.arc(hx, hy, cd, 0, Math.PI * 2);
    ctx.fill();
    if (f.bloom > 0.05) {
      ctx.fillStyle = `rgba(232, 181, 74, ${f.bloom.toFixed(2)})`;
      for (let i = 0; i < PETALS; i++) {
        const a = (i / PETALS) * Math.PI * 2 + f.phase;
        ctx.beginPath();
        ctx.arc(hx + Math.cos(a) * cd * 1.5, hy + Math.sin(a) * cd * 1.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.font = 'italic 12px "Lora Var", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(90, 74, 52, 0.7)';
    ctx.fillText(f.name, hx, hy + f.r + 22);
    ctx.textAlign = 'left';
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
