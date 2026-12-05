/**
 * Topiary hedge shear reveal.
 *
 * The frame is one overgrown hedge. Shears clip along three horizontal guide strings; the
 * hedge above each string falls away as tumbling clippings, and the garden page shows through
 * where the green was cut back. What remains is a neat trimmed frame around the new page.
 * The whole pass ends about 1.17 s after the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_MS = 50; // delay after the click
const SWEEP_MS = 280; // one pass of the shears across the frame
const PASS_STARTS = [50, 360, 670]; // three passes, top to bottom
const PASS_BANDS = [
  [-80, 0.26],
  [0.26, 0.52],
  [0.52, 1.02],
]; // share of the height each pass clears (last one clears to the floor)
const FLUFF_AT = 950; // the trimmed frame fluffs once the passes are done
const FLUFF_MS = 220;
const RING_PX = 88; // width of the hedge frame that stays
const COL_PX = 84; // hedge cluster spacing
const ROW_PX = 70;
const CLIPPINGS_PER = 4; // pieces each cut cluster throws
const GRAVITY = 1500; // px per second squared
const GROW_MS = 560; // regrow animation
const TONES = ['#24402b', '#2e5237', '#3f6b46'];
const ACCENT = '#5b8a5e';
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-hedge]');
const ctx = canvas.getContext('2d');
const plaque = document.querySelector('[data-plaque]');
const trimBtn = document.querySelector('#trim-btn');
const regrowBtn = document.querySelector('#regrow-btn');

let W = 1;
let H = 1;
let clusters = [];
let clippings = [];
let phase = 'idle'; // idle | trim | grow
let t0 = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const outBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

function measure() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clusters = [];
  const cols = Math.ceil(W / COL_PX) + 1;
  const rows = Math.ceil(H / ROW_PX) + 1;
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c * COL_PX - 20 + rand() * 26;
      const cy = r * ROW_PX - 16 + rand() * 24;
      const r0 = 26 + rand() * 16;
      const circles = [
        { dx: 0, dy: 0, rr: r0, tone: TONES[Math.floor(rand() * TONES.length)] },
        { dx: (rand() - 0.5) * r0, dy: (rand() - 0.5) * r0 * 0.7, rr: r0 * 0.62, tone: TONES[Math.floor(rand() * TONES.length)] },
        { dx: (rand() - 0.5) * r0 * 0.9, dy: -r0 * 0.42 - rand() * 6, rr: r0 * 0.34, tone: rand() > 0.72 ? ACCENT : TONES[Math.floor(rand() * TONES.length)] },
      ];
      const edge = cx < RING_PX || cx > W - RING_PX || cy < RING_PX || cy > H - RING_PX;
      clusters.push({ cx, cy, r: r0, circles, edge, fallen: false });
    }
  }
}

function spawnClippings(x, y) {
  for (let i = 0; i < CLIPPINGS_PER; i++) {
    clippings.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 190,
      vy: -60 + Math.random() * 120,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      s: 5 + Math.random() * 9,
      tone: TONES[Math.floor(Math.random() * TONES.length)],
      born: performance.now(),
      life: 620 + Math.random() * 320,
    });
  }
  if (clippings.length > 340) clippings.splice(0, clippings.length - 340);
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  const el = now - t0;

  // Clippings in the air.
  for (const p of clippings) {
    const age = now - p.born;
    if (age > p.life) continue;
    const t = age / 1000;
    const alpha = clamp01(1.4 - (age / p.life) * 1.4);
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(p.x + p.vx * t, p.y + p.vy * t + 0.5 * GRAVITY * t * t);
    ctx.rotate(p.rot + p.vr * t);
    ctx.fillStyle = p.tone;
    ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Shears + guide string while a pass is running.
  let shear = null;
  if (phase === 'trim') {
    for (let k = 0; k < PASS_STARTS.length; k++) {
      const start = PASS_STARTS[k];
      const q = (el - start) / SWEEP_MS;
      if (q > 0 && q < 1) {
        const lineY = PASS_BANDS[k][1] * H;
        const sx = W * easeInOut(q);
        shear = { x: sx, y: lineY, snip: Math.sin(now * 0.045) * 0.22 };
        ctx.setLineDash([10, 12]);
        ctx.strokeStyle = 'rgba(240, 234, 217, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, lineY);
        ctx.lineTo(W, lineY);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
    }
  }

  // The hedge itself.
  const fluff = phase === 'trim' ? Math.sin(clamp01((el - FLUFF_AT) / FLUFF_MS) * Math.PI) * 0.13 : 0;
  const grow = phase === 'grow' ? outBack(clamp01(el / GROW_MS)) : 1;
  for (const c of clusters) {
    if (c.fallen) continue;
    const scale = phase === 'grow' ? Math.max(0.001, grow) : 1 + fluff;
    for (const o of c.circles) {
      ctx.beginPath();
      ctx.arc(c.cx + o.dx * scale, c.cy + o.dy * scale, Math.max(0.5, o.rr * scale), 0, Math.PI * 2);
      ctx.fillStyle = o.tone;
      ctx.fill();
    }
  }

  if (shear) {
    // Two blades and two handles, snipping as they travel.
    const { x, y, snip } = shear;
    ctx.strokeStyle = '#e2ddd0';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 64, y - 22 - snip * 40);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 64, y + 22 + snip * 40);
    ctx.stroke();
    ctx.fillStyle = '#2b2620';
    ctx.beginPath();
    ctx.arc(x - 2, y - 8 - snip * 10, 7, 0, Math.PI * 2);
    ctx.arc(x - 2, y + 8 + snip * 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath();
    ctx.arc(x + 6, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function cutPasses(now) {
  const el = now - t0;
  for (let k = 0; k < PASS_STARTS.length; k++) {
    const start = PASS_STARTS[k];
    if (el < start || el > start + SWEEP_MS) continue;
    const q = (el - start) / SWEEP_MS;
    const sx = W * easeInOut(q);
    const top = PASS_BANDS[k][0] * H;
    const bottom = PASS_BANDS[k][1] * H;
    for (const c of clusters) {
      if (c.fallen || c.edge) continue;
      if (c.cy >= top && c.cy < bottom && c.cx + c.r <= sx + 14) {
        c.fallen = true;
        spawnClippings(c.cx, c.cy);
      }
    }
  }
}

function loop(now) {
  const el = now - t0;
  if (phase === 'trim') {
    cutPasses(now);
    if (el >= FLUFF_AT + FLUFF_MS + 40) {
      plaque.style.display = 'none';
      phase = 'idle';
      render(now);
      return;
    }
  } else if (phase === 'grow') {
    if (el >= GROW_MS + 40) {
      plaque.style.opacity = '1';
      plaque.style.visibility = 'visible';
      phase = 'idle';
      render(now);
      return;
    }
  }
  render(now);
  requestAnimationFrame(loop);
}

function trim() {
  if (phase !== 'idle') return;
  measure();
  phase = 'trim';
  t0 = performance.now();
  plaque.style.transition = 'opacity 0.18s ease-out, transform 0.18s ease-out';
  plaque.style.opacity = '0';
  plaque.style.transform = 'translateY(-56%)';
  requestAnimationFrame(loop);
}

function regrow() {
  if (phase !== 'idle') return;
  phase = 'grow';
  t0 = performance.now();
  clippings = [];
  for (const c of clusters) c.fallen = false;
  plaque.style.visibility = 'visible';
  plaque.style.display = 'block';
  plaque.style.transition = 'opacity 0.2s ease-out';
  plaque.style.transform = 'translateY(-50%)';
  requestAnimationFrame(loop);
  // Fade the plaque back in near the end of the growth.
  setTimeout(() => {
    plaque.style.opacity = '1';
  }, 380);
}

trimBtn.addEventListener('click', trim);
regrowBtn.addEventListener('click', regrow);
window.addEventListener('resize', () => {
  const wasIdle = phase === 'idle';
  measure();
  if (wasIdle) render(performance.now());
});

measure();
render(performance.now());
