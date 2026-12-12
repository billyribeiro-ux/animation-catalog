/**
 * Glass gilding. Wet amber size is brushed inside hand-lettered outlines on the back of a
 * dark shop-window pane, sheets of gold leaf flutter down onto the tack while loose flakes
 * drift past, and a burnish pass with a white backing leaves the word blazing mirror-bright.
 * Every frame is a pure function of the clock, so the loop seeks, holds and restarts clean.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'AURUM';
const LOOP = 13.2;           // seconds in one full pass
const T_SIZE = [0.2, 2.6];   // wet size brushed into the outlines
const T_LEAF = [2.6, 6.2];   // leaf settles, loose flakes drift off
const T_BURN = [6.2, 7.4];   // burnish + white backing
const T_HOLD = [7.4, 12.2];  // the word blazes while sheens pass across it
const T_FADE = [12.2, 12.9]; // the pass fades, then the loop starts again
const SHEEN_EVERY = 2.8;     // seconds between sheen passes during the hold
const FLAKES = 1500;         // leaf flakes sampled inside the letters
const MISS_EVERY = 8;        // every nth flake misses the size and drifts off
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-scene]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = [...document.querySelectorAll('[data-chip]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const frac = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (a, b, x) => { const s = frac(x, a, b); return s * s * (3 - 2 * s); };
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (c1, c2, u) => `rgb(${Math.round(c1[0] + (c2[0] - c1[0]) * u)},${Math.round(c1[1] + (c2[1] - c1[1]) * u)},${Math.round(c1[2] + (c2[2] - c1[2]) * u)})`;

const ROUGH_RGB = [[197, 157, 73], [224, 186, 96], [239, 208, 124], [178, 135, 61], [214, 172, 84]];
const GOLD_RGB = [246, 216, 118];
const FONT = () => `800 ${fontPx}px "Mona Sans Var", "Inter Var", sans-serif`;

let W = 2, H = 2, fontPx = 100, capH = 70, baseY = 0, wordW = 0;
let letterX = [], adv = [];
let bgLayer = null, halo = null, letterLayer = null, scratch = null, sctx = null;
let pad = 40, sw = 2, sh = 2;
let inside = [], flakes = [], holes = [];
let lastStage = -1;

const makeLayer = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fontPx = Math.min(W * 0.215, H * 0.3);
  const probe = makeLayer(4, 4).getContext('2d');
  probe.font = FONT();
  adv = [...WORD].map((ch) => probe.measureText(ch).width);
  const track = fontPx * 0.055;
  wordW = adv.reduce((a, b) => a + b, 0) + track * (WORD.length - 1);
  capH = fontPx * 0.72;
  baseY = H * 0.54 + capH / 2;
  letterX = [];
  let cx = (W - wordW) / 2;
  for (const a of adv) { letterX.push(cx); cx += a + track; }
  buildBg(); buildHalo(); buildLetterLayer(); sampleInside(); buildFlakes();
}

function buildBg() {
  bgLayer = makeLayer(W * DPR, H * DPR);
  const c = bgLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = c.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0c1216');
  grad.addColorStop(0.5, '#111b1f');
  grad.addColorStop(1, '#0a1013');
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(-0.32);
  c.fillStyle = 'rgba(190, 214, 206, 0.028)';
  c.fillRect(-W, -H * 0.18, W * 2, H * 0.1);
  c.fillRect(-W, H * 0.16, W * 2, H * 0.055);
  c.restore();
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,6,8,0.55)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

function buildHalo() {
  halo = makeLayer(256, 256);
  const c = halo.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,250,232,0.9)');
  g.addColorStop(0.4, 'rgba(255,240,200,0.32)');
  g.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
}

function buildLetterLayer() {
  pad = Math.round(fontPx * 0.18);
  sw = Math.round(wordW + pad * 2);
  sh = Math.round(capH + pad * 2);
  letterLayer = makeLayer(sw * DPR, sh * DPR);
  const c = letterLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = c.createLinearGradient(0, pad, 0, pad + capH);
  grad.addColorStop(0, '#f0a94e');
  grad.addColorStop(0.55, '#d98f35');
  grad.addColorStop(1, '#b96f22');
  c.font = FONT();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillStyle = grad;
  for (let i = 0; i < WORD.length; i++) c.fillText(WORD[i], letterX[i] - letterX[0] + pad, pad + capH);
  scratch = makeLayer(sw * DPR, sh * DPR);
  sctx = scratch.getContext('2d');
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function sampleInside() {
  inside = [];
  const s = 0.5;
  const off = makeLayer(W * s, H * s);
  const c = off.getContext('2d');
  c.scale(s, s);
  c.font = FONT();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillStyle = '#fff';
  for (let i = 0; i < WORD.length; i++) c.fillText(WORD[i], letterX[i], baseY);
  const img = c.getImageData(0, 0, off.width, off.height).data;
  const step = 3;
  for (let j = 0; j < off.height; j += step) {
    for (let i = 0; i < off.width; i += step) {
      if (img[(j * off.width + i) * 4 + 3] > 110) inside.push({ x: (i + 0.5) / s, y: (j + 0.5) / s });
    }
  }
  if (inside.length === 0) inside.push({ x: W / 2, y: H / 2 });
}

function buildFlakes() {
  flakes = [];
  for (let k = 0; k < FLAKES; k++) {
    const h1 = hash(k), h2 = hash(k + 0.31), h3 = hash(k + 0.77), h4 = hash(k + 1.13);
    const p = inside[Math.floor(h1 * inside.length)];
    const miss = k % MISS_EVERY === 0;
    flakes.push({
      tx: p.x + (miss ? (h2 - 0.5) * 26 : 0),
      ty: miss ? baseY + 20 + h3 * 70 : p.y,
      miss,
      land: T_LEAF[0] + 0.1 + ((p.x - letterX[0]) / wordW) * 2.0 + h4 * 0.9,
      fall: 0.55 + h2 * 0.45,
      x0: p.x + (h3 - 0.5) * 70,
      y0: baseY - capH - 14 - h4 * 80,
      rot: h1 * TAU,
      spin: (h2 - 0.5) * 7,
      size: 2.6 + h3 * 3.0,
      tone: Math.floor(h4 * ROUGH_RGB.length) % ROUGH_RGB.length,
    });
  }
  holes = [];
  for (let k = 0; k < 9; k++) {
    holes.push({ yf: 0.08 + hash(k + 50) * 0.84, hh: 5 + hash(k + 51) * 9, close: 0.08 + hash(k + 52) * 0.54 });
  }
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const s = frac(t, T_SIZE[0], T_SIZE[1]);
  const b = frac(t, T_BURN[0], T_BURN[1]);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgLayer, 0, 0, W, H);

  const st = t < T_LEAF[0] ? 0 : t < T_BURN[0] ? 1 : 2;
  if (st !== lastStage) { lastStage = st; chips.forEach((c, i) => c.classList.toggle('on', i === st)); }

  ctx.font = FONT();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // white backing behind the leaf, so the word blazes once burnished
  if (b > 0) {
    ctx.fillStyle = '#faf3e2';
    ctx.globalAlpha = 0.9 * b;
    for (let i = 0; i < WORD.length; i++) ctx.fillText(WORD[i], letterX[i], baseY);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < WORD.length; i++) {
      const r = Math.max(adv[i], capH) * 0.9;
      ctx.globalAlpha = 0.38 * b;
      ctx.drawImage(halo, letterX[i] + adv[i] / 2 - r, baseY - capH / 2 - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // etched outline guide on the glass
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = 'rgba(210,192,146,0.85)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < WORD.length; i++) ctx.strokeText(WORD[i], letterX[i], baseY);

  // wet amber size brushed into the outlines; brush streaks close as the brush works
  if (s > 0) {
    ctx.globalAlpha = Math.min(1, 0.25 + s * 0.75);
    if (s < 1) {
      sctx.globalCompositeOperation = 'source-over';
      sctx.clearRect(0, 0, sw, sh);
      sctx.globalAlpha = 1;
      sctx.drawImage(letterLayer, 0, 0, sw, sh);
      sctx.globalCompositeOperation = 'destination-out';
      sctx.fillStyle = '#000';
      for (const hole of holes) {
        const open = 1 - smooth(hole.close, hole.close + 0.16, s);
        if (open < 0.02) continue;
        sctx.globalAlpha = open;
        sctx.fillRect(0, pad + hole.yf * capH - hole.hh / 2, sw, hole.hh);
      }
      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(scratch, letterX[0] - pad, baseY - capH - pad, sw, sh);
    } else {
      ctx.drawImage(letterLayer, letterX[0] - pad, baseY - capH - pad, sw, sh);
    }
  }

  // gold leaf: landed flakes build the letter, airborne ones flutter down, misses drift off
  for (let k = 0; k < flakes.length; k++) {
    const f = flakes[k];
    const age = t - (f.land - f.fall);
    if (t >= f.land && !f.miss) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = mix(ROUGH_RGB[f.tone], GOLD_RGB, b);
      ctx.fillRect(f.tx - f.size / 2, f.ty - f.size / 2, f.size, f.size);
      if ((k & 3) === 0) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = 'rgba(120,84,28,0.6)';
        ctx.fillRect(f.tx - f.size / 2, f.ty + f.size / 2 - 1, f.size, 1);
      }
    } else if (age > 0) {
      const u = clamp01(age / f.fall);
      const e = u * u * (3 - 2 * u);
      let x = f.x0 + (f.tx - f.x0) * e;
      let y = f.y0 + (f.ty - f.y0) * (u * u * 0.4 + e * 0.6);
      let a = 1;
      if (f.miss && u >= 1) {
        const over = t - f.land;
        if (over > 0.4) continue;
        y += over * 120;
        x += over * 26;
        a = 1 - over / 0.4;
      } else if (u >= 1) continue;
      ctx.globalAlpha = a * 0.95;
      ctx.fillStyle = '#ffe6a1';
      const sz = f.size * 0.9;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.rot + f.spin * age);
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }

  // burnish: a bright polish gradient over the leaf
  if (b > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * b;
    const grad = ctx.createLinearGradient(0, baseY - capH, 0, baseY);
    grad.addColorStop(0, 'rgba(255,240,190,0.9)');
    grad.addColorStop(0.5, 'rgba(255,214,110,0.35)');
    grad.addColorStop(1, 'rgba(180,120,30,0.55)');
    ctx.fillStyle = grad;
    for (let i = 0; i < WORD.length; i++) ctx.fillText(WORD[i], letterX[i], baseY);
  }

  // sheens pass across the blazing word, over and over while it holds
  const sweep = t > T_HOLD[0] ? ((t - T_HOLD[0]) % SHEEN_EVERY) / SHEEN_EVERY : 0;
  if (sweep > 0.04 && sweep < 0.96) {
    const sx = letterX[0] - 240 + sweep * (wordW + 480);
    const grad = ctx.createLinearGradient(sx - 170, 0, sx + 170, 0);
    grad.addColorStop(0, 'rgba(255,246,214,0)');
    grad.addColorStop(0.5, 'rgba(255,246,214,0.8)');
    grad.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = grad;
    for (let i = 0; i < WORD.length; i++) ctx.fillText(WORD[i], letterX[i], baseY);
  }

  // sparkles on the burnished gold
  if (b > 0.5) {
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 34; k++) {
      const p = inside[Math.floor(hash(300 + k) * inside.length)];
      const tw = Math.pow(Math.max(0, Math.sin(t * 2.8 + hash(31 + k) * TAU)), 8);
      if (tw < 0.05) continue;
      ctx.globalAlpha = tw * b;
      ctx.fillStyle = '#fff6dc';
      ctx.fillRect(p.x - 1, p.y - 1, 2.2, 2.2);
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  const veil = Math.max(frac(t, T_FADE[0], T_FADE[1]), 1 - frac(t, 0, 0.2));
  if (veil > 0) {
    ctx.globalAlpha = veil;
    ctx.fillStyle = '#0a1014';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = 1;
}

async function boot() {
  try {
    await Promise.all([document.fonts.load('800 100px "Mona Sans Var"'), document.fonts.ready]);
  } catch (e) { /* fall back to the next family in the stack */ }
  layout();
  render(0);
  requestAnimationFrame(frame);
}

let t0 = 0;
function frame(now) {
  if (!t0) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
boot();

let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(layout);
});
