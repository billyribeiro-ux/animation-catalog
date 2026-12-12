/**
 * Brinicle. Super-cold brine leaks from the pack ice and freezes into a growing tube; when
 * the tip reaches the seafloor an impact bloom marks the touch, a frozen apron spills outward
 * in feathered spokes, and a starfish crawls out of its path. One scene clock drives every
 * beat; the loop fades and forms again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GROW_TIME = 3.4;  // seconds for the tube tip to reach the floor
const SPILL_TIME = 0.9; // impact bloom at the touch
const APRON_TIME = 3.1; // seconds for the frozen pool to spread to full radius
const HOLD_TIME = 2.0;  // seconds the frozen scene holds before the reset
const FADE_TIME = 1.0;  // seconds of fade out and in at the loop point
const WARMUP = 0.9;     // seconds of growth already done when the page opens
const TUBE_X = 0.60;    // where the brine channel sits, as a share of the width
const APRON_R = 240;    // full apron radius, px at 720p design size
const SNOW_COUNT = 130; // marine snow specks drifting through the water
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const LOOP = GROW_TIME + SPILL_TIME + APRON_TIME + HOLD_TIME + FADE_TIME;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1, h = 1, u = 1;
let iceY = 0, floorY = 0, x0 = 0;
let water = null, iceGrad = null, floorGrad = null, shaftGrad = null, vignette = null, glowSprite = null;
const bumps = [], fringes = [], snow = [], spokes = [], rocks = [], specks = [], shafts = [];

let seed = 23;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
  iceY = h * 0.13; floorY = h * 0.86; x0 = w * TUBE_X;

  water = ctx.createLinearGradient(0, 0, 0, h);
  water.addColorStop(0, '#0a2136'); water.addColorStop(0.5, '#071a2c'); water.addColorStop(1, '#0d2a40');
  iceGrad = ctx.createLinearGradient(0, 0, 0, iceY + 20);
  iceGrad.addColorStop(0, '#b9d9ea'); iceGrad.addColorStop(1, '#e8f5fd');
  floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, '#152b3c'); floorGrad.addColorStop(1, '#081521');
  shaftGrad = ctx.createLinearGradient(0, iceY, 0, h * 0.8);
  shaftGrad.addColorStop(0, 'rgba(150,200,232,0.16)'); shaftGrad.addColorStop(1, 'rgba(150,200,232,0)');
  vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(2,8,16,0)'); vignette.addColorStop(1, 'rgba(2,8,16,0.55)');

  bumps.length = fringes.length = snow.length = spokes.length = rocks.length = specks.length = shafts.length = 0;
  seed = 23;
  for (let i = 0; i < 26; i++) bumps.push({ x: (i / 25) * w, r: 10 + rnd() * 16 });
  for (let i = 0; i < 44; i++) fringes.push({ x: rnd() * w, len: 6 + rnd() * 20 });
  for (let i = 0; i < SNOW_COUNT; i++) snow.push({ x: rnd() * w, y0: rnd() * h, sp: 6 + rnd() * 16, ph: rnd() * TAU, sz: 0.8 + rnd() * 1.6 });
  for (let i = 0; i < 44; i++) spokes.push({ a: (i / 44) * TAU + (rnd() - 0.5) * 0.1, len: 0.62 + rnd() * 0.38, b1: 0.38 + rnd() * 0.2, b2: 0.66 + rnd() * 0.2, ba: 0.5 + rnd() * 0.35 });
  for (let i = 0; i < 6; i++) rocks.push({ x: rnd() * w, y: floorY + 10 + rnd() * (h - floorY - 26), rx: 12 + rnd() * 26, ry: 6 + rnd() * 10 });
  for (let i = 0; i < 10; i++) specks.push({ ph: rnd() });
  shafts.push({ x: 0.3, sz: 120, ph: 0 }, { x: 0.52, sz: 200, ph: 2.1 }, { x: 0.76, sz: 150, ph: 4.2 });

  glowSprite = document.createElement('canvas');
  glowSprite.width = 64; glowSprite.height = 64;
  const g = glowSprite.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  rg.addColorStop(0, 'rgba(190,225,248,0.9)'); rg.addColorStop(1, 'rgba(190,225,248,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
}

function drawStar(x, y, rot, wig, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(4,10,18,0.5)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.6, s * 0.95, s * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d9683f';
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5 - Math.PI / 2 + Math.sin(wig + k * 1.7) * 0.07;
    const tx = Math.cos(a) * s, ty = Math.sin(a) * s;
    const blx = Math.cos(a + 0.62) * s * 0.44, bly = Math.sin(a + 0.62) * s * 0.44;
    const brx = Math.cos(a - 0.62) * s * 0.44, bry = Math.sin(a - 0.62) * s * 0.44;
    if (k === 0) ctx.moveTo(blx, bly); else ctx.lineTo(blx, bly);
    ctx.quadraticCurveTo(tx * 1.26, ty * 1.26, brx, bry);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b6502e';
  ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill();
  ctx.restore();
}

function render(t) {
  const gp = clamp01(t / GROW_TIME);
  const eased = 1 - (1 - gp) ** 2;
  const tipY = iceY + (floorY - iceY - 4 * u) * eased;
  const tipX = x0 + Math.sin(t * 0.9) * 7 * u;
  const apronP = clamp01((t - GROW_TIME) / APRON_TIME);
  const apronE = 1 - (1 - apronP) ** 1.7;
  const R = APRON_R * u * apronE;
  const flee = clamp01((t - 4.2) / 2.6);
  const fadeOut = clamp01((t - (LOOP - FADE_TIME)) / FADE_TIME);
  const fadeIn = clamp01(1 - t / 0.4);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = water; ctx.fillRect(0, 0, w, h);

  // light shafts under the ice
  for (const s of shafts) {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 0.6 + s.ph);
    ctx.fillStyle = shaftGrad;
    const sx = s.x * w, sw2 = s.sz * u, sk = sw2 * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx - sw2 / 2, iceY); ctx.lineTo(sx + sw2 / 2, iceY);
    ctx.lineTo(sx + sw2 / 2 + sk, h * 0.8); ctx.lineTo(sx - sw2 / 2 + sk, h * 0.8);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // marine snow
  ctx.fillStyle = 'rgba(188,214,234,0.6)';
  for (const s of snow) {
    ctx.globalAlpha = 0.22 + 0.3 * Math.abs(Math.sin(t * 0.8 + s.ph));
    ctx.fillRect(s.x, (s.y0 + t * s.sp) % h, s.sz * u, s.sz * u);
  }
  ctx.globalAlpha = 1;

  // seafloor and rocks
  ctx.fillStyle = floorGrad; ctx.fillRect(0, floorY, w, h - floorY);
  for (const rk of rocks) {
    ctx.fillStyle = '#1b2f40';
    ctx.beginPath(); ctx.ellipse(rk.x, rk.y, rk.rx * u, rk.ry * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,190,215,0.2)';
    ctx.beginPath(); ctx.ellipse(rk.x - rk.rx * 0.2 * u, rk.y - rk.ry * 0.35 * u, rk.rx * 0.6 * u, rk.ry * 0.4 * u, 0, 0, TAU); ctx.fill();
  }

  // pool glow where the brine lands
  if (apronP > 0) {
    ctx.globalAlpha = 0.5 * Math.min(1, apronP * 2.5);
    ctx.drawImage(glowSprite, x0 - R * 1.4, floorY - R * 0.4, R * 2.8, R * 1.1);
    ctx.globalAlpha = 1;
  }

  // the pack ice, its scalloped edge, fringe needles and the brine channel
  ctx.fillStyle = iceGrad; ctx.fillRect(0, 0, w, iceY);
  ctx.fillStyle = '#d9edf9';
  for (const b of bumps) { ctx.beginPath(); ctx.arc(b.x, iceY, b.r * u, 0, Math.PI); ctx.fill(); }
  ctx.strokeStyle = 'rgba(214,238,250,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const f2 of fringes) { ctx.moveTo(f2.x, iceY); ctx.lineTo(f2.x + 2, iceY + f2.len * u); }
  ctx.stroke();
  ctx.globalAlpha = 0.55;
  ctx.drawImage(glowSprite, x0 - 46 * u, iceY - 30 * u, 92 * u, 66 * u);
  ctx.globalAlpha = 1;

  // the tube: glow, body, bright sheen, tip nub
  const midX = x0 + (tipX - x0) * 0.5 + Math.sin(t * 0.8 + 1) * 9 * u;
  const midY = (iceY + tipY) * 0.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, iceY - 8 * u); ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.strokeStyle = 'rgba(140,195,230,0.12)'; ctx.lineWidth = 30 * u; ctx.stroke();
  ctx.strokeStyle = 'rgba(206,233,248,0.8)'; ctx.lineWidth = 15 * u; ctx.stroke();
  ctx.strokeStyle = 'rgba(240,250,255,0.65)'; ctx.lineWidth = 4.5 * u; ctx.stroke();
  ctx.globalAlpha = 0.7;
  ctx.drawImage(glowSprite, tipX - 26 * u, tipY - 26 * u, 52 * u, 52 * u);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eaf6fd';
  ctx.beginPath(); ctx.arc(tipX, tipY, 5.5 * u, 0, TAU); ctx.fill();

  // brine shimmer descending inside the tube
  ctx.fillStyle = 'rgba(226,244,255,0.9)';
  for (const sp2 of specks) {
    const s = (t * 0.5 + sp2.ph) % 1;
    const bx = (1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * midX + s * s * tipX;
    const by = (1 - s) * (1 - s) * (iceY - 8 * u) + 2 * (1 - s) * s * midY + s * s * tipY;
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 7 + sp2.ph * 9);
    ctx.fillRect(bx - 1.2 * u, by, 2.4 * u, 5 * u);
  }
  ctx.globalAlpha = 1;

  // impact bloom where the tip touches down
  const boom = t - GROW_TIME;
  if (boom >= 0 && boom < SPILL_TIME) {
    const f = boom / SPILL_TIME;
    const sz = (70 + f * 190) * u;
    ctx.globalAlpha = 0.85 * (1 - f);
    ctx.drawImage(glowSprite, tipX - sz / 2, floorY - sz / 2, sz, sz);
    ctx.globalAlpha = 1;
  }

  // the frozen apron: feathered spokes and a bright pool, squashed into the floor plane
  if (apronP > 0) {
    ctx.save();
    ctx.translate(x0, floorY);
    ctx.scale(1, 0.42);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(214,240,255,0.55)';
    ctx.lineWidth = 2 * u;
    for (const s of spokes) {
      const ca = Math.cos(s.a), sa = Math.sin(s.a);
      ctx.beginPath();
      ctx.moveTo(ca * R * 0.12, sa * R * 0.12);
      ctx.lineTo(ca * R * s.len, sa * R * s.len);
      ctx.moveTo(ca * R * s.b1, sa * R * s.b1);
      ctx.lineTo(Math.cos(s.a + s.ba) * R * s.b1 * 0.72, Math.sin(s.a + s.ba) * R * s.b1 * 0.72);
      ctx.moveTo(ca * R * s.b2, sa * R * s.b2);
      ctx.lineTo(Math.cos(s.a - s.ba) * R * s.b2 * 0.7, Math.sin(s.a - s.ba) * R * s.b2 * 0.7);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(232,248,255,0.4)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(238,250,255,0.22)';
    ctx.beginPath(); ctx.arc(0, 0, Math.max(1, R * 0.34), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // the starfish, at home until the apron reaches for it
  drawStar(x0 + 108 * u + flee * 195 * u, floorY + 16 * u - flee * 24 * u + Math.sin(t * 2.6) * 2.5 * u,
    -0.12 - flee * 0.22 + Math.sin(t * 1.8) * 0.05, t * 6, 24 * u);

  // readout chip
  const chipW = 268 * u, chipH = 40 * u, chipX = w - chipW - w * 0.05, chipY = h - chipH - 34 * u;
  ctx.fillStyle = 'rgba(6,14,26,0.72)';
  ctx.beginPath(); ctx.roundRect(chipX, chipY, chipW, chipH, 9 * u); ctx.fill();
  ctx.fillStyle = 'rgba(240,250,255,0.9)';
  ctx.font = `500 ${Math.round(12.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`BRINE ${(-21.3 + Math.sin(t * 1.3) * 0.2).toFixed(1)} C · TUBE ${(eased * 18.7).toFixed(1)} m`, chipX + 16 * u, chipY + chipH / 2 + 1);

  ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  const fade = Math.max(fadeOut, fadeIn);
  if (fade > 0) { ctx.fillStyle = `rgba(4,10,18,${fade.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
}

layout();
new ResizeObserver(layout).observe(hero);

let t0 = -1;
function frame(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const t = ((nowMs - t0) / 1000 + WARMUP) % LOOP; // rAF hands us ms: to seconds once, at the clock
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
