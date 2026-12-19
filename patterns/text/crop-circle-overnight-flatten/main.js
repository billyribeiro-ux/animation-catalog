/**
 * Crop-circle overnight flatten. A dawn aerial over wheat: scrolling flattens swathes of
 * crop in swirled arcs that bend toward each glyph's spiral centre, tracing a stacked
 * word across the field and closing a flattened ring. The field is drawn at half
 * resolution; standing crop is baked once, flattened stalks are stamped as sprites.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINES = ['SIG', 'NAL'];
const SWEEP_START = 0.08; // progress where the first glyph starts flattening
const SWEEP_STEP = 0.13; // progress between one glyph and the next
const SWEEP_DUR = 0.15; // progress span of one glyph's sweep
const RING_FROM = 0.88; // progress where the flattened ring starts closing
const RING_TO = 1.0;
const STALK_STEP = 4.4; // half-res pixels between flattened-stalk samples
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');

const GLYPH_COUNT = LINES.join('').length;
let fw = 2, fh = 2;
let base = null, sprites = [], ringPts = [], gradeLin = null, vigRad = null;
let layer = null, lctx = null;
let glyphs = [], flat = [], maskData = null;
let dirty = true;
let fontsReady = false;
let lastChip = '';

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

function makeRnd(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function buildSprites() {
  sprites = [];
  for (let k = 0; k < 16; k++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const g = c.getContext('2d');
    g.translate(8, 8);
    g.rotate((k * Math.PI) / 8);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(110, 84, 30, 0.55)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-4.5, 3.5);
    g.quadraticCurveTo(0, -4.5, 4.5, 2.5);
    g.stroke();
    g.strokeStyle = '#eedcb0';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-4.5, 2.5);
    g.quadraticCurveTo(0, -5.5, 4.5, 1.5);
    g.stroke();
    sprites.push(c);
  }
}

function buildField() {
  base = document.createElement('canvas');
  base.width = fw;
  base.height = fh;
  const b = base.getContext('2d');
  const rnd = makeRnd(5);
  const grad = b.createLinearGradient(0, 0, fw, fh);
  grad.addColorStop(0, '#cf9d4e');
  grad.addColorStop(0.5, '#bd8c40');
  grad.addColorStop(1, '#a97c36');
  b.fillStyle = grad;
  b.fillRect(0, 0, fw, fh);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * fw, y = rnd() * fh, r = 18 + rnd() * 60;
    const rg = b.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, rnd() > 0.5 ? 'rgba(232, 202, 120, 0.10)' : 'rgba(120, 86, 34, 0.10)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    b.fillStyle = rg;
    b.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 1; i <= 4; i++) {
    b.fillStyle = 'rgba(96, 66, 26, 0.10)';
    b.fillRect((fw * i) / 5 - 3, 0, 6, fh);
  }
  const tones = ['#8a6428', '#a37c34', '#b9924a', '#7d5a24'];
  for (let y = 1; y < fh; y += 3.1) {
    for (let x = 1; x < fw; x += 3.1) {
      b.fillStyle = tones[(rnd() * 4) | 0];
      b.globalAlpha = 0.5 + rnd() * 0.5;
      b.fillRect(x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 2.4, 1.6, 5.2 + rnd() * 2.6);
    }
  }
  b.globalAlpha = 1;
}

function buildRing() {
  ringPts = [];
  const cx = fw / 2, cy = fh * 0.4;
  const addRow = (rx, ry) => {
    const segs = [[172, 360], [0, 96]];
    for (const [a0, a1] of segs) {
      for (let t = a0; t < a1; t += 1.45) {
        const th = (t * Math.PI) / 180;
        const ang = th + Math.PI / 2;
        ringPts.push({
          x: cx + Math.cos(th) * rx,
          y: cy + Math.sin(th) * ry,
          si: ((Math.round(ang / (Math.PI / 8)) % 16) + 16) % 16,
        });
      }
    }
  };
  addRow(fw * 0.44, fh * 0.36);
  addRow(fw * 0.44 - 8, fh * 0.36 - 6);
}

function buildGrade() {
  gradeLin = ctx.createLinearGradient(0, 0, fw, fh);
  gradeLin.addColorStop(0, 'rgba(255, 236, 190, 0.15)');
  gradeLin.addColorStop(0.55, 'rgba(255, 236, 190, 0.02)');
  gradeLin.addColorStop(1, 'rgba(70, 44, 10, 0.16)');
  vigRad = ctx.createRadialGradient(fw / 2, fh * 0.46, Math.min(fw, fh) * 0.42, fw / 2, fh * 0.46, Math.max(fw, fh) * 0.72);
  vigRad.addColorStop(0, 'rgba(46, 28, 8, 0)');
  vigRad.addColorStop(1, 'rgba(46, 28, 8, 0.36)');
}

function glyphProgress(i, p) {
  return clamp01((p - (SWEEP_START + i * SWEEP_STEP)) / SWEEP_DUR);
}

function buildGlyphs() {
  const m = document.createElement('canvas');
  m.width = fw;
  m.height = fh;
  const c = m.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, fw, fh);
  c.font = '800 100px "Mona Sans Var", sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const track = 26;
  const widths = LINES.map((line) => {
    let w = 0;
    for (const ch of line) w += c.measureText(ch).width;
    return w + track * (line.length - 1);
  });
  const size = Math.min((100 * (fw * 0.6)) / Math.max(...widths), fh * 0.325);
  c.font = `800 ${size.toFixed(1)}px "Mona Sans Var", sans-serif`;
  const cap = c.measureText('H').actualBoundingBoxAscent || 72;
  const sTrack = track * (size / 100);
  const cy = fh * 0.4;
  const lineGap = cap * 0.42;
  glyphs = [];
  let index = 0;
  LINES.forEach((line, li) => {
    const totalW = widths[li] * (size / 100);
    let x = fw / 2 - totalW / 2;
    const lineCy = cy + (li - (LINES.length - 1) / 2) * (cap + lineGap);
    const y0 = lineCy - cap / 2, y1 = lineCy + cap / 2;
    for (const ch of line) {
      const adv = c.measureText(ch).width;
      c.fillStyle = '#fff';
      c.fillText(ch, x, lineCy + cap / 2);
      glyphs.push({ x0: x, w: adv, y0: y0 - 4, y1: y1 + 4, ch, bx: x, base: lineCy + cap / 2, size });
      x += adv + sTrack;
      index++;
    }
  });
  const img = c.getImageData(0, 0, fw, fh);
  maskData = img.data;
  const rnd = makeRnd(31);
  flat = glyphs.map(() => []);
  for (let y = 2; y < fh; y += STALK_STEP) {
    for (let x = 2; x < fw; x += STALK_STEP) {
      if (maskData[(y * fw + x) * 4] < 120) continue;
      let gi = -1;
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        if (x >= g.x0 && x < g.x0 + g.w && y >= g.y0 && y <= g.y1) { gi = i; break; }
      }
      if (gi < 0) continue;
      const g = glyphs[gi];
      const cx = g.x0 + g.w / 2, cyG = (g.y0 + g.y1) / 2;
      const ang = Math.atan2(y - cyG, x - cx) + Math.PI / 2 + (rnd() - 0.5) * 0.5;
      flat[gi].push({
        x, y,
        u: (x - g.x0) / g.w,
        si: ((Math.round(ang / (Math.PI / 8)) % 16) + 16) % 16,
        a: 0.75 + rnd() * 0.25,
      });
    }
  }
  flat.forEach((list) => list.sort((a, b) => a.u - b.u));
}

function chipText(p) {
  const rp = clamp01((p - RING_FROM) / (RING_TO - RING_FROM));
  if (rp >= 1) return `${GLYPH_COUNT} GLYPHS · RING LAID`;
  if (rp > 0) return `RING ${String(Math.round(rp * 100)).padStart(3, '0')}%`;
  let done = 0, sweeping = false;
  for (let i = 0; i < GLYPH_COUNT; i++) {
    const gp = glyphProgress(i, p);
    if (gp >= 0.95) done++;
    else if (gp > 0) sweeping = true;
  }
  if (done === 0 && !sweeping) return `GLYPHS 0/${GLYPH_COUNT} · CROP STANDING`;
  return `GLYPHS ${done}/${GLYPH_COUNT}${sweeping ? ' · SWEEPING' : ''}`;
}

function draw(p) {
  ctx.drawImage(base, 0, 0);
  for (let i = 0; i < glyphs.length; i++) {
    const gp = glyphProgress(i, p);
    if (gp <= 0) continue;
    const g = glyphs[i];
    // stamp the swirled stalk sprites onto a spare layer, then keep only what falls
    // inside the letterform itself (destination-in), so every glyph reads as its letter
    const bx = g.x0 - 30, by = g.y0 - 30, bw = g.w + 60, bh = g.y1 - g.y0 + 60;
    lctx.clearRect(bx, by, bw, bh);
    const list = flat[i];
    let k = 0;
    while (k < list.length && list[k].u <= gp) k++;
    for (let j = 0; j < k; j++) {
      const st = list[j];
      lctx.globalAlpha = st.a;
      lctx.drawImage(sprites[st.si], st.x - 8, st.y - 8);
    }
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'destination-in';
    lctx.font = `800 ${g.size.toFixed(1)}px "Mona Sans Var", sans-serif`;
    lctx.textAlign = 'left';
    lctx.textBaseline = 'alphabetic';
    lctx.fillStyle = '#fff';
    lctx.fillText(g.ch, g.bx, g.base);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, bx, by, bw, bh, bx, by, bw, bh);
    if (gp < 1) {
      const xf = g.x0 + g.w * gp;
      const fg = ctx.createLinearGradient(xf - 46, 0, xf, 0);
      fg.addColorStop(0, 'rgba(244, 228, 170, 0)');
      fg.addColorStop(1, 'rgba(244, 228, 170, 0.3)');
      ctx.fillStyle = fg;
      ctx.fillRect(xf - 46, g.y0 - 6, 46, g.y1 - g.y0 + 12);
      ctx.fillStyle = 'rgba(84, 58, 18, 0.35)';
      ctx.fillRect(xf, g.y0 - 4, 16, g.y1 - g.y0 + 8);
      ctx.fillStyle = 'rgba(250, 238, 196, 0.75)';
      ctx.fillRect(xf - 2, g.y0 - 6, 2.5, g.y1 - g.y0 + 12);
    }
  }
  const rp = clamp01((p - RING_FROM) / (RING_TO - RING_FROM));
  if (rp > 0) {
    const n = Math.floor(rp * ringPts.length);
    for (let i = 0; i < n; i++) ctx.drawImage(sprites[ringPts[i].si], ringPts[i].x - 8, ringPts[i].y - 8);
  }
  ctx.fillStyle = gradeLin;
  ctx.fillRect(0, 0, fw, fh);
  ctx.fillStyle = vigRad;
  ctx.fillRect(0, 0, fw, fh);
  const ct = chipText(p);
  if (ct !== lastChip) { chipEl.textContent = ct; lastChip = ct; }
}

function layout() {
  const W = Math.max(2, stage.clientWidth);
  const H = Math.max(2, stage.clientHeight);
  fw = Math.max(2, Math.round(W / 2));
  fh = Math.max(2, Math.round(H / 2));
  canvas.width = fw;
  canvas.height = fh;
  layer = document.createElement('canvas');
  layer.width = fw;
  layer.height = fh;
  lctx = layer.getContext('2d');
  buildSprites();
  buildField();
  buildRing();
  buildGrade();
  if (fontsReady) buildGlyphs();
  dirty = true;
}

function current() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function frame() {
  if (dirty) {
    dirty = false;
    draw(current());
  }
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => { dirty = true; }, { passive: true });
window.addEventListener('resize', layout);
layout();
(async () => {
  try {
    await document.fonts.load('800 100px "Mona Sans Var"');
  } catch (e) { /* fall back to system fonts */ }
  fontsReady = true;
  buildGlyphs();
  dirty = true;
})();
requestAnimationFrame(frame);
