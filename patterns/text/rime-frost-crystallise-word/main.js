/**
 * Rime frost crystallise. Frost feathers creep in from the edges of a frozen night pane and
 * thicken along the strokes of a word hidden in the glass until RIME stands crystalline;
 * warm breath patches then open melted clear pools through the letters before the whole pane
 * thaws and the night freezes again. Frost is stamped incrementally into an offscreen canvas,
 * the melt erases it, and the cycle is a pure function of the clock.
 */

// --- Tunables ---
const WORD = 'RIME';
const EDGE_REACH = 175; // px of pane depth the edge lace can occupy
const EDGE_T0 = 0.35; // seconds before the first lace appears at the frame
const EDGE_SPAN = 2.3; // seconds for the lace to finish reaching its deepest feather
const WORD_T0 = 1.5; // seconds before the word begins to crystallise
const WORD_SPAN = 0.95; // seconds for the crystals to sweep across the word
const THAW = [5.7, 6.9]; // seconds window in which the whole pane thaws clear
const CYCLE = 7.2; // seconds of the full freeze-thaw cycle
const PATCHES = [
  { t0: 2.95, life: 1.9, x: 0.4, y: 0.42, dx: 0.028, dy: -0.01, r: 0.21 },
  { t0: 3.75, life: 1.9, x: 0.63, y: 0.52, dx: -0.024, dy: -0.008, r: 0.17 },
  { t0: 4.55, life: 1.8, x: 0.5, y: 0.3, dx: 0.018, dy: 0.012, r: 0.14 },
]; // breath-warm patches: start, life, drift and radius as viewport fractions
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const keepClear = [...document.querySelectorAll('.masthead, .panel, .chip')];

let W = 1;
let H = 1;
let fontSize = 120;
let frost = null;
let fctx = null;
let maskData = null;
let box = { x: 0, y: 0, w: 0, h: 0 };
let edgeSites = [];
let wordSites = [];
let glints = [];
let flakes = [];
let lights = [];
let skyGrad = null;
let fogGrad = null;
let vignette = null;
let edgeIdx = 0;
let wordIdx = 0;
let lastTc = -1;
let lastChip = '';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function maskAlpha(x, y) {
  const px = Math.max(0, Math.min(W - 1, x | 0));
  const py = Math.max(0, Math.min(H - 1, y | 0));
  return maskData ? maskData[(py * W + px) * 4 + 3] : 0;
}

function inExclusion(x, y) {
  return keepClear.some((el) => {
    const r = el.getBoundingClientRect();
    return x > r.left - 26 && x < r.right + 26 && y > r.top - 26 && y < r.bottom + 26;
  });
}

function buildSites() {
  edgeSites = [];
  wordSites = [];
  let guard = 0;
  while (edgeSites.length < 780 && guard++ < 14000) {
    const x = 14 + Math.random() * (W - 28);
    const y = 14 + Math.random() * (H - 28);
    const d = Math.min(x, y, W - x, H - y);
    if (d > EDGE_REACH) continue;
    if (Math.random() > 1 - d / EDGE_REACH + 0.06) continue;
    if (inExclusion(x, y)) continue;
    edgeSites.push({
      x,
      y,
      thr: EDGE_T0 + Math.pow(d / EDGE_REACH, 1.4) * EDGE_SPAN * (0.8 + Math.random() * 0.2),
      big: false,
      a0: Math.random() * Math.PI * 2,
      spread: 0.45 + Math.random() * 0.5,
      len: 5 + Math.random() * 4.5,
      bend: (Math.random() - 0.5) * 4,
    });
  }
  edgeSites.sort((a, b) => a.thr - b.thr);
  guard = 0;
  while (wordSites.length < 760 && guard++ < 12000) {
    const x = box.x + Math.random() * box.w;
    const y = box.y + Math.random() * box.h;
    if (maskAlpha(x, y) < 110 || Math.random() > 0.62) continue;
    const nx = box.w > 0 ? (x - box.x) / box.w : 0;
    wordSites.push({
      x,
      y,
      thr: WORD_T0 + nx * WORD_SPAN * 0.85 + Math.random() * WORD_SPAN * 0.15,
      big: true,
      a0: Math.random() * Math.PI * 2,
      spread: 0.5 + Math.random() * 0.6,
      len: 7 + Math.random() * 5,
      bend: (Math.random() - 0.5) * 5,
    });
  }
  wordSites.sort((a, b) => a.thr - b.thr);
  glints = wordSites
    .filter((s, i) => i % 46 === 0)
    .map((s) => ({ x: s.x, y: s.y, ph: Math.random() * 6.3, nx: (s.x - box.x) / (box.w || 1) }));
}

function stamp(s) {
  const n = s.big ? 5 : 3;
  fctx.strokeStyle = s.big ? 'rgba(242, 249, 255, 0.92)' : 'rgba(226, 240, 252, 0.66)';
  for (let k = 0; k < n; k++) {
    const a = s.a0 + (k - (n - 1) / 2) * s.spread;
    const len = s.len * (0.65 + 0.7 * (((k * 37 + 13) % 10) / 10));
    fctx.lineWidth = s.big ? (k % 2 ? 1.0 : 1.8) : 1.0;
    fctx.beginPath();
    fctx.moveTo(s.x, s.y);
    fctx.quadraticCurveTo(
      s.x + Math.cos(a) * len * 0.5 + s.bend,
      s.y + Math.sin(a) * len * 0.5 - 1.5,
      s.x + Math.cos(a) * len,
      s.y + Math.sin(a) * len - 2.5
    );
    fctx.stroke();
  }
  fctx.fillStyle = s.big ? 'rgba(252, 254, 255, 0.98)' : 'rgba(236, 246, 255, 0.7)';
  fctx.beginPath();
  fctx.arc(s.x, s.y, s.big ? 1.7 : 1.0, 0, Math.PI * 2);
  fctx.fill();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.font = '800 100px "Mona Sans Var", "Inter Var", sans-serif';
  ctx.letterSpacing = '1.2px';
  const m = ctx.measureText(WORD);
  fontSize = Math.min((100 * (W * 0.52)) / (m.width || 1), H * 0.3);

  // rasterise the word once to sample where its strokes are
  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const mx = mask.getContext('2d');
  mx.fillStyle = '#fff';
  mx.font = `800 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  mx.letterSpacing = `${fontSize * 0.012}px`;
  mx.textAlign = 'center';
  mx.textBaseline = 'middle';
  mx.fillText(WORD, W / 2, H * 0.44);
  const img = mx.getImageData(0, 0, W, H);
  maskData = img.data;
  let minX = W;
  let minY = H;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < H; y += 3) {
    for (let x = 0; x < W; x += 3) {
      if (maskData[(y * W + x) * 4 + 3] > 110) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  box = maxX > minX ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : { x: W / 2 - 100, y: H / 2 - 50, w: 200, h: 100 };

  frost = document.createElement('canvas');
  frost.width = W;
  frost.height = H;
  fctx = frost.getContext('2d');
  edgeIdx = 0;
  wordIdx = 0;
  lastTc = -1;
  buildSites();

  skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, '#0a111d');
  skyGrad.addColorStop(1, '#18273b');
  fogGrad = ctx.createLinearGradient(0, H * 0.74, 0, H);
  fogGrad.addColorStop(0, 'rgba(186, 204, 226, 0)');
  fogGrad.addColorStop(1, 'rgba(186, 204, 226, 0.06)');
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  vignette.addColorStop(0, 'rgba(5, 9, 15, 0)');
  vignette.addColorStop(1, 'rgba(5, 9, 15, 0.32)');

  flakes = [];
  for (let i = 0; i < 64; i++) {
    flakes.push({
      x0: Math.random() * W,
      y0: Math.random() * (H + 30),
      sp: 14 + Math.random() * 22,
      w: 0.3 + Math.random() * 0.7,
      ph: Math.random() * 6.3,
      r: 0.8 + Math.random() * 1.6,
    });
  }
  lights = [];
  for (let i = 0; i < 6; i++) {
    lights.push({
      x: Math.random() * W,
      y: H * (0.55 + Math.random() * 0.35),
      r: 2 + Math.random() * 3.5,
      a: 0.1 + Math.random() * 0.1,
    });
  }
}

function render(tms) {
  const t = (((tms / 1000) % CYCLE) + CYCLE) % CYCLE;
  if (t < lastTc) {
    fctx.clearRect(0, 0, W, H);
    edgeIdx = 0;
    wordIdx = 0;
  }
  lastTc = t;

  // grow: stamp every crystal whose moment has come
  while (edgeIdx < edgeSites.length && edgeSites[edgeIdx].thr <= t) stamp(edgeSites[edgeIdx++]);
  while (wordIdx < wordSites.length && wordSites[wordIdx].thr <= t) stamp(wordSites[wordIdx++]);

  // melt: breath patches erase the frost they drift over
  const melts = [];
  for (const p of PATCHES) {
    const tp = t - p.t0;
    if (tp > 0 && tp < p.life) {
      const cx = (p.x + p.dx * tp) * W;
      const cy = (p.y + p.dy * tp) * H;
      const r = p.r * H * easeOut(smooth(0, p.life * 0.6, tp));
      fctx.save();
      fctx.globalCompositeOperation = 'destination-out';
      const g = fctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(cx, cy, r, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();
      melts.push({ cx, cy, r, a: smooth(0, 0.3, tp) * (1 - smooth(p.life * 0.62, p.life, tp)) });
    }
  }

  // paint the night behind the glass
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);
  lights.forEach((l) => {
    ctx.fillStyle = `rgba(224, 186, 128, ${(l.a * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(224, 186, 128, ${l.a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(230, 240, 252, 0.22)';
  flakes.forEach((f) => {
    const y = ((f.y0 + f.sp * t) % (H + 30)) - 15;
    const x = f.x0 + Math.sin(t * f.w + f.ph) * 16;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, H * 0.74, W, H * 0.26);

  // the ghost of the hidden word, fading as the crystals take it over
  const wordG = smooth(WORD_T0, WORD_T0 + WORD_SPAN, t);
  if (wordG < 0.98) {
    ctx.globalAlpha = 0.14 * (1 - wordG);
    ctx.fillStyle = '#cfe2f4';
    ctx.font = `800 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.letterSpacing = `${fontSize * 0.012}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(WORD, W / 2, H * 0.44);
    ctx.globalAlpha = 1;
  }

  // the frost itself, thawing at the end of the cycle
  const thaw = smooth(THAW[0], THAW[1], t);
  ctx.globalAlpha = 1 - thaw;
  ctx.drawImage(frost, 0, 0);
  ctx.globalAlpha = 1;

  // breath-warm haze over each melted patch
  melts.forEach((m) => {
    if (m.a <= 0.01) return;
    const g = ctx.createRadialGradient(m.cx, m.cy, m.r * 0.15, m.cx, m.cy, m.r * 0.95);
    g.addColorStop(0, `rgba(236, 243, 250, ${(0.13 * m.a).toFixed(3)})`);
    g.addColorStop(0.55, `rgba(255, 226, 196, ${(0.05 * m.a).toFixed(3)})`);
    g.addColorStop(1, 'rgba(236, 243, 250, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(m.cx, m.cy, m.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // ice glints on the crystallised letters
  glints.forEach((g) => {
    const grown = smooth(WORD_T0 + g.nx * WORD_SPAN * 0.85, WORD_T0 + g.nx * WORD_SPAN * 0.85 + 0.25, t);
    const a = grown * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tms * 0.004 + g.ph))) * (1 - thaw);
    if (a <= 0.03) return;
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = a * 0.55;
    ctx.fillRect(g.x - 4, g.y - 0.5, 8, 1);
    ctx.globalAlpha = 1;
  });

  // window frame and vignette
  ctx.strokeStyle = '#161f2b';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.strokeStyle = 'rgba(185, 205, 232, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(19, 19, W - 38, H - 38);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const label = t < WORD_T0 ? '01 · rime lace' : t < PATCHES[0].t0 ? '02 · crystallise' : '03 · thaw';
  if (label !== lastChip) {
    lastChip = label;
    chip.textContent = label;
  }
}

const boot = async () => {
  try {
    await document.fonts.load('800 100px "Mona Sans Var"');
  } catch (e) {
    /* fall back to the generic sans */
  }
  window.addEventListener('resize', layout);
  layout();
  render(0);
  let t0 = null;
  const frame = (now) => {
    if (t0 === null) t0 = now;
    render(now - t0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
boot();
