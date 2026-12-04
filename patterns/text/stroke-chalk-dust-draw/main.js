/**
 * Chalk dust draw. A chalk stick writes the word stroke by stroke: every stroke is a
 * jittered, grainy line (the jitter is precomputed per stroke, so the chalk holds still
 * once drawn) with a bright tip at the moving end, while dust particles puff off the
 * freshly drawn edge, drift, settle on the ledge below and stay there.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WRITE = 3.4; // seconds to write the whole word
const HOLD = 1.5; // seconds the finished word holds before it fades
const FADE = 0.5; // seconds the wipe-away fade takes
const JITTER = 3.4; // px of perpendicular wobble in the chalk line
const DUST_PER_FRAME = 3; // particles emitted at the tip each drawn frame
const STEP = 6; // px between sampled points along a stroke
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const LOOP = WRITE + HOLD + FADE;
const clamp01 = (u) => Math.max(0, Math.min(1, u));
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Letterforms for "chalk" in a 236x90 design box, baseline at y 84.
const arc = (cx, cy, r, a0, a1) => {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = a0 + ((a1 - a0) * i) / 24;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};
const GLYPHS = [
  { off: 0, strokes: [arc(28, 56, 24, 0.3 * Math.PI, 1.72 * Math.PI)] },
  { off: 66, strokes: [[[2, 10], [2, 84]], [[2, 52], [12, 36], [24, 36], [32, 48], [32, 84]]] },
  { off: 126, strokes: [arc(20, 62, 20, -0.4 * Math.PI, 1.5 * Math.PI), [[40, 42], [40, 84]]] },
  { off: 178, strokes: [[[6, 10], [4, 42], [4, 84]]] },
  { off: 202, strokes: [[[4, 10], [4, 84]], [[32, 40], [6, 58]], [[14, 52], [34, 84]]] },
];

// Build screen-space jittered strokes, plus static chalk grain along each one.
let strokes = [];
let totalLen = 0;
let acc = 0;

let width = 1;
let height = 1;
let scale = 1;
let wordX = 0;
let wordY = 0;
let ledgeY = 0;

const dust = [];
const settled = [];

function build() {
  const rng = mulberry32(20240);
  strokes = [];
  acc = 0;
  GLYPHS.forEach((glyph) => {
    glyph.strokes.forEach((raw) => {
      const base = raw.map(([x, y]) => [wordX + (x + glyph.off) * scale, wordY + y * scale]);
      // Resample every STEP px, then offset each sample perpendicular to the line.
      const pts = [base[0].slice()];
      let carried = 0;
      for (let i = 1; i < base.length; i++) {
        const [ax, ay] = base[i - 1];
        const [bx, by] = base[i];
        const segLen = Math.hypot(bx - ax, by - ay);
        const dx = (bx - ax) / segLen;
        const dy = (by - ay) / segLen;
        let d = STEP - carried;
        while (d < segLen) {
          const j = (rng() - 0.5) * JITTER;
          pts.push([ax + dx * d - dy * j, ay + dy * d + dx * j]);
          d += STEP;
        }
        carried = segLen - (d - STEP);
      }
      pts.push(base[base.length - 1].slice());
      const seg = [];
      let len = 0;
      for (let i = 1; i < pts.length; i++) {
        len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        seg.push(len);
      }
      const grain = [];
      const count = Math.ceil(len / 7);
      for (let i = 0; i < count; i++) {
        grain.push({
          u: rng(),
          off: (rng() - 0.5) * 11,
          a: 0.1 + rng() * 0.22,
          r: 0.7 + rng() * 1.5,
        });
      }
      strokes.push({ pts, seg, len, t0: 0, t1: 0, grain, end: pts[pts.length - 1] });
    });
  });
  totalLen = strokes.reduce((sum, st) => sum + st.len, 0);
  strokes.forEach((st) => {
    st.t0 = (acc / totalLen) * WRITE;
    acc += st.len;
    st.t1 = (acc / totalLen) * WRITE;
  });
}

// Path along a stroke between two length fractions.
function partial(st, f0, f1, widthPx, style) {
  const l0 = st.len * Math.max(0, f0);
  const l1 = st.len * Math.min(1, f1);
  if (l1 <= l0) return;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = style;
  ctx.lineWidth = widthPx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let started = false;
  for (let i = 1; i < st.pts.length; i++) {
    const segStart = i >= 2 ? st.seg[i - 2] : 0;
    const segEnd = st.seg[i - 1];
    if (segEnd < l0) continue;
    const [ax, ay] = st.pts[i - 1];
    const [bx, by] = st.pts[i];
    const u0 = (l0 - segStart) / (segEnd - segStart);
    const u1 = Math.min(1, (l1 - segStart) / (segEnd - segStart));
    if (!started) {
      ctx.moveTo(ax + (bx - ax) * Math.max(0, u0), ay + (by - ay) * Math.max(0, u0));
      started = true;
    }
    if (u1 < 1) {
      ctx.lineTo(ax + (bx - ax) * u1, ay + (by - ay) * u1);
      break;
    }
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.min(2.7, (width * 0.52) / 236);
  wordX = width * 0.3;
  wordY = height * 0.58 - 45 * scale;
  ledgeY = height * 0.86;
  build();
}

let lastMs = 0;

function render(ms) {
  const dt = Math.min(0.05, Math.max(0.001, (ms - lastMs) / 1000));
  lastMs = ms;
  const t = (ms / 1000) % LOOP;
  const fade = t > WRITE + HOLD ? Math.max(0, 1 - (t - WRITE - HOLD) / FADE) : 1;
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  // Ledge.
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, ledgeY, width, 12);
  ctx.fillStyle = '#a9744a';
  ctx.fillRect(0, ledgeY, width, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(0, ledgeY + 12, width, 6);

  // Dust that has already settled on the ledge.
  settled.forEach((d) => {
    ctx.globalAlpha = d.a;
    ctx.fillStyle = '#e8ece2';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // The chalk strokes drawn so far, their grain, and the bright moving tip.
  ctx.globalAlpha = 1;
  strokes.forEach((st) => {
    const frac = clamp01((t - st.t0) / Math.max(0.001, st.t1 - st.t0));
    if (frac <= 0) return;
    partial(st, 0, frac, 9, `rgba(242, 244, 239, ${0.85 * fade})`);
    st.grain.forEach((g) => {
      if (g.u > frac) return;
      const at = g.u * st.len;
      let i = 0;
      while (i < st.seg.length && st.seg[i] < at) i++;
      const segStart = i >= 1 ? st.seg[i - 1] : 0;
      const u = st.seg[i] === segStart ? 0 : (at - segStart) / (st.seg[i] - segStart);
      const [ax, ay] = st.pts[i];
      const [bx, by] = st.pts[i + 1];
      const dx = (bx - ax) / (st.seg[i] - segStart || 1);
      const dy = (by - ay) / (st.seg[i] - segStart || 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(244, 246, 240, ${(g.a * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ax + (bx - ax) * u - dy * g.off, ay + (by - ay) * u + dx * g.off, g.r, 0, Math.PI * 2);
      ctx.fill();
    });
    if (frac < 1) {
      partial(st, Math.max(0, frac - 0.1), frac, 11, `rgba(255, 255, 252, ${0.95 * fade})`);
    }
  });

  // Dust puffing off the freshly drawn tip.
  strokes.forEach((st) => {
    const frac = clamp01((t - st.t0) / Math.max(0.001, st.t1 - st.t0));
    if (frac <= 0 || frac >= 1) return;
    const at = frac * st.len;
    let i = 0;
    while (i < st.seg.length - 1 && st.seg[i] < at) i++;
    const tip = st.pts[Math.min(i + 1, st.pts.length - 1)];
    for (let n = 0; n < DUST_PER_FRAME; n++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 26 + Math.random() * 60;
      dust.push({
        x: tip[0] + (Math.random() - 0.5) * 8,
        y: tip[1] + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 22,
        age: 0,
        life: 0.75 + Math.random() * 0.55,
        r: 0.9 + Math.random() * 1.6,
      });
    }
  });

  ctx.fillStyle = '#eef1e9';
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.age += dt;
    if (p.age >= p.life) {
      dust.splice(i, 1);
      continue;
    }
    p.vx *= 0.94;
    p.vy = p.vy * 0.94 + 95 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y >= ledgeY - 1) {
      settled.push({ x: p.x, y: ledgeY - 1 - Math.random() * 2.5, r: p.r * 0.8, a: 0.3 });
      if (settled.length > 520) settled.shift();
      dust.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = 0.5 * (1 - p.age / p.life) * fade;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();

const frame = (ms) => {
  render(ms);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
