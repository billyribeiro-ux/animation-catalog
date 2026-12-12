/**
 * Lichtenberg arc growth. A fixed-seed spark tree is grown once along the pixels of the
 * headline (branch tips steer toward the nearest letterform pixel, so the ferning prefers
 * the glyph paths), and every frame is a pure function of a seconds clock: tap, growth,
 * full burn, dim to a charged afterimage, fade, re-tap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VOLTAGE';
const LOOP = 7.4;            // seconds per discharge cycle
const T_TAP = 1.05;          // the tap flash holds until here
const T_GROW = [0.9, 2.6];   // window in which the tree is born
const T_BURN = [2.75, 5.0];  // full burn: bright from ~3.2 to ~4.7
const T_AFTER = [5.0, 5.8];  // dims into the charged afterimage
const T_FADE = [6.8, 7.2];   // afterimage fades out, then the next tap
const MAX_SEGS = 1100;       // segments in the spark tree
const PLATE = { x: 0.38, y: 0.07, w: 0.565, h: 0.86 }; // acrylic sheet, viewport fractions
const SEED = 9;              // fixed seed: the same tree every load
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let width = 1;
let height = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let plateC = null;
let pts = [];
let segs = [];
let wordSize = 150;
let wordCx = 0;
let wordCy = 0;
let root = { x: 0, y: 0 };
let built = false;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function makePlateTexture() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  plateC = document.createElement('canvas');
  plateC.width = Math.max(2, Math.round(plate.w * dpr));
  plateC.height = Math.max(2, Math.round(plate.h * dpr));
  const o = plateC.getContext('2d');
  o.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = o.createLinearGradient(0, 0, plate.w * 0.35, plate.h);
  g.addColorStop(0, '#111722');
  g.addColorStop(0.5, '#0e1219');
  g.addColorStop(1, '#0b0e14');
  roundRectPath(o, 0.5, 0.5, plate.w - 1, plate.h - 1, 16);
  o.fillStyle = g;
  o.fill();
  const s = o.createLinearGradient(0, 0, plate.w, plate.h);
  s.addColorStop(0.25, 'rgba(255,255,255,0)');
  s.addColorStop(0.38, 'rgba(255,255,255,0.045)');
  s.addColorStop(0.5, 'rgba(255,255,255,0)');
  roundRectPath(o, 0.5, 0.5, plate.w - 1, plate.h - 1, 16);
  o.fillStyle = s;
  o.fill();
  o.strokeStyle = 'rgba(255,255,255,0.1)';
  o.lineWidth = 1;
  roundRectPath(o, 0.5, 0.5, plate.w - 1, plate.h - 1, 16);
  o.stroke();
  o.strokeStyle = 'rgba(255,255,255,0.16)';
  o.lineWidth = 1.4;
  const m = 16;
  const L = 22;
  [[m, m, 1, 1], [plate.w - m, m, -1, 1], [m, plate.h - m, 1, -1], [plate.w - m, plate.h - m, -1, -1]].forEach(
    ([x, y, sx, sy]) => {
      o.beginPath();
      o.moveTo(x + sx * L, y);
      o.lineTo(x, y);
      o.lineTo(x, y + sy * L);
      o.stroke();
    }
  );
}

function build() {
  built = false;
  const rnd = mulberry32(SEED);
  // Rasterise the word and keep its pixels: these are the paths the sparks prefer.
  const off = document.createElement('canvas');
  off.width = Math.max(4, Math.round(plate.w));
  off.height = Math.max(4, Math.round(plate.h));
  const o = off.getContext('2d');
  let size = 150;
  o.font = `900 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
  const w100 = Math.max(1, o.measureText(WORD).width);
  size = Math.min((plate.w * 0.86 * size) / w100, plate.h * 0.34);
  wordSize = size;
  o.font = `900 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  o.fillText(WORD, off.width / 2, off.height * 0.42);
  const data = o.getImageData(0, 0, off.width, off.height).data;
  pts = [];
  for (let y = 0; y < off.height; y += 4) {
    for (let x = 0; x < off.width; x += 4) {
      if (data[(y * off.width + x) * 4 + 3] > 120) {
        pts.push({ x: plate.x + x, y: plate.y + y });
      }
    }
  }
  // Grow the tree: each tip steers toward its nearest letterform pixel, ferns where the
  // letters run out, and forks now and then. Birth times spread across the growth window.
  root = { x: plate.x + plate.w * 0.06, y: plate.y + plate.h * 0.84 };
  wordCx = plate.x + plate.w / 2;
  wordCy = plate.y + plate.h * 0.42;
  segs = [];
  const tips = [{ x: root.x, y: root.y, dx: 0.5, dy: -0.85, gen: 0 }];
  let guard = 0;
  while (segs.length < MAX_SEGS && tips.length && guard < 40000) {
    guard++;
    const i = (rnd() * tips.length) | 0;
    const tip = tips[i];
    let best = null;
    let bd = Infinity;
    for (const q of pts) {
      const dx = q.x - tip.x;
      const dy = q.y - tip.y;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    let dirx;
    let diry;
    if (best) {
      const bd2 = Math.sqrt(bd) || 1;
      const tx = (best.x - tip.x) / bd2;
      const ty = (best.y - tip.y) / bd2;
      dirx = tip.dx * 0.42 + tx * 0.6 + (rnd() - 0.5) * 0.55;
      diry = tip.dy * 0.42 + ty * 0.6 + (rnd() - 0.5) * 0.55;
    } else {
      dirx = tip.dx + (rnd() - 0.5) * 0.9;
      diry = tip.dy + (rnd() - 0.5) * 0.9;
    }
    const dl = Math.hypot(dirx, diry) || 1;
    dirx /= dl;
    diry /= dl;
    const len = (tip.gen < 2 ? 11 : tip.gen < 4 ? 7.5 : 5.5) + rnd() * 4;
    const nx = tip.x + dirx * len;
    const ny = tip.y + diry * len;
    if (nx < plate.x + 12 || nx > plate.x + plate.w - 12 || ny < plate.y + 12 || ny > plate.y + plate.h - 12) {
      tips.splice(i, 1);
      continue;
    }
    segs.push({
      x1: tip.x,
      y1: tip.y,
      x2: nx,
      y2: ny,
      gen: tip.gen,
      birth: T_GROW[0] + (segs.length / MAX_SEGS) * (T_GROW[1] - T_GROW[0]) + rnd() * 0.06,
      seed: rnd() * 6.28,
    });
    tip.x = nx;
    tip.y = ny;
    tip.dx = dirx;
    tip.dy = diry;
    if (rnd() < 0.17 && tip.gen < 7) {
      const a = Math.atan2(diry, dirx) + (rnd() < 0.5 ? 1 : -1) * (0.55 + rnd() * 0.6);
      tips.push({ x: nx, y: ny, dx: Math.cos(a), dy: Math.sin(a), gen: tip.gen + 1 });
      tip.gen += 1;
    }
  }
  built = true;
}

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  plate = { x: PLATE.x * width, y: PLATE.y * height, w: PLATE.w * width, h: PLATE.h * height };
  makePlateTexture();
  build();
}

function draw(t) {
  const w = width;
  const h = height;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0c1016');
  bg.addColorStop(1, '#080a0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (plateC) ctx.drawImage(plateC, plate.x, plate.y, plate.w, plate.h);

  const burn = smooth(T_BURN[0], T_BURN[0] + 0.45, t) * (1 - smooth(T_BURN[1] - 0.3, T_BURN[1] + 0.15, t));
  const after = smooth(T_AFTER[0], T_AFTER[1], t) * (1 - smooth(T_FADE[0], T_FADE[1], t));
  const tap = smooth(0.02, 0.16, t) * (1 - smooth(1.05, 1.55, t));

  ctx.save();
  roundRectPath(ctx, plate.x + 5, plate.y + 5, plate.w - 10, plate.h - 10, 14);
  ctx.clip();

  if (built) {
    // Etched ghost lettering, always on the sheet.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(190, 214, 255, 0.13)';
    ctx.lineWidth = 1.4;
    ctx.font = `900 ${wordSize}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.strokeText(WORD, wordCx, wordCy);
    ctx.fillStyle = 'rgba(190, 214, 255, 0.12)';
    ctx.font = '500 12px "Inter Var", sans-serif';
    ctx.fillText('1.2 MV · CAST ACRYLIC · SPECIMEN 07', wordCx, plate.y + plate.h * 0.6);

    // Letter pixels light up at full burn and linger faintly in the afterimage.
    if (burn > 0.02 || after > 0.02) {
      const da = Math.max(burn, after * 0.12);
      ctx.fillStyle = '#f4f9ff';
      for (let i = 0; i < pts.length; i += 2) {
        const q = pts[i];
        const fl = 0.55 + 0.45 * Math.sin(t * 31 + i * 1.7);
        ctx.globalAlpha = da * fl;
        ctx.fillRect(q.x - 1.1, q.y - 1.1, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    }

    // The spark tree: halo pass, then the bright core.
    ctx.lineCap = 'round';
    const base = t < T_BURN[0] ? 0.3 : 0;
    for (const s of segs) {
      if (t < s.birth) continue;
      const fresh = Math.max(0, 1 - (t - s.birth) / 0.45);
      let a = Math.max(burn, base * (0.45 + 0.55 * fresh), after * 0.16);
      if (a <= 0.004) continue;
      a *= 0.88 + 0.12 * Math.sin(t * 46 + s.seed * 7);
      const lw = Math.max(1.1, 3.2 - s.gen * 0.42);
      ctx.globalAlpha = a * 0.3;
      ctx.strokeStyle = '#5f97e8';
      ctx.lineWidth = lw + 3.5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.globalAlpha = a;
      ctx.strokeStyle = a > 0.72 ? '#ffffff' : a > 0.3 ? '#cfe2ff' : '#93b6e0';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Tap flash at the contact point and the burn bloom, both additive.
    ctx.globalCompositeOperation = 'lighter';
    if (tap > 0.01) {
      const r = 60 + 90 * tap;
      const g = ctx.createRadialGradient(root.x, root.y, 0, root.x, root.y, r);
      g.addColorStop(0, `rgba(230, 240, 255, ${0.85 * tap})`);
      g.addColorStop(0.4, `rgba(150, 190, 255, ${0.35 * tap})`);
      g.addColorStop(1, 'rgba(150, 190, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(root.x, root.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(235, 244, 255, ${0.8 * tap})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.4;
        const L = 10 + 22 * tap;
        ctx.moveTo(root.x + Math.cos(a) * 4, root.y + Math.sin(a) * 4);
        ctx.lineTo(root.x + Math.cos(a) * L, root.y + Math.sin(a) * L);
      }
      ctx.stroke();
    }
    if (burn > 0.02) {
      const r = plate.w * 0.62;
      const g = ctx.createRadialGradient(wordCx, wordCy, 0, wordCx, wordCy, r);
      g.addColorStop(0, `rgba(191, 224, 255, ${0.3 * burn})`);
      g.addColorStop(1, 'rgba(191, 224, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
    }
    ctx.globalCompositeOperation = 'source-over';

    // Contact ember.
    ctx.fillStyle = t < T_AFTER[0] ? 'rgba(225, 238, 255, 0.9)' : 'rgba(160, 190, 230, 0.3)';
    ctx.beginPath();
    ctx.arc(root.x, root.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Readout chip on the sheet: state word and kilovolts agree with the picture.
  const state =
    t < T_TAP ? 'CONTACT' : t < T_BURN[0] ? 'CREEPER' : t < T_AFTER[0] ? 'ARC LIT' : t < T_FADE[0] ? 'AFTERGLOW' : 'RECHARGE';
  let kv;
  if (t < T_TAP) kv = 12.4 + tap * 1.4;
  else if (t < T_BURN[0]) kv = 12.4 + ((t - T_TAP) / (T_BURN[0] - T_TAP)) * 15.2;
  else if (t < T_AFTER[0]) kv = 28 + Math.sin(t * 9) * 0.25;
  else if (t < T_FADE[0]) kv = 9.6;
  else kv = 9.6 + ((t - T_FADE[0]) / (LOOP - T_FADE[0])) * 2.8;
  const label = `${state} · ${kv.toFixed(1)} kV`;
  ctx.font = '600 12px "Inter Var", sans-serif';
  const tw = ctx.measureText(label).width;
  const chX = plate.x + plate.w - tw - 40;
  const chY = plate.y + 18;
  ctx.fillStyle = 'rgba(20, 26, 36, 0.72)';
  roundRectPath(ctx, chX, chY, tw + 24, 30, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, chX, chY, tw + 24, 30, 7);
  ctx.stroke();
  ctx.fillStyle = state === 'ARC LIT' ? '#dfeaff' : '#9fb4cf';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, chX + 12, chY + 16);
  ctx.fillStyle = 'rgba(190, 214, 255, 0.35)';
  ctx.font = '500 12px "Inter Var", sans-serif';
  ctx.fillText('LICHTENBERG FIGURE · 12 MM SHEET', plate.x + 22, plate.y + plate.h - 20);
}

layout();
window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  layout();
});

function frame(nowMs) {
  draw(((nowMs / 1000) % LOOP + LOOP) % LOOP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
