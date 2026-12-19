/**
 * Sunspot transit. A bipolar pair rides solar rotation across a white-light disc.
 * The pair's longitude is a pure function of the clock: it rises flattened at the
 * east limb, opens to full width over the central meridian and rests half-set at
 * the west limb. Granulation is pre-rendered twice and cross-faded so the
 * photosphere boils without per-particle work inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_MS = 1000; // matches firstMs in pattern.json
const CM_AT_FIRST = -78.5; // pair longitude (deg, east negative) at the first capture
const RATE = 44.8; // degrees of solar rotation per second
const HOLD_DEG = 76; // longitude where the pair comes to rest at the west limb
const LAT_DEG = 10; // heliographic latitude of the pair
const SEP_DEG = 20; // heliographic separation of the bipolar pair
const LEAD_UMBRA = 19; // umbra radius of the leading spot at R = 260
const LEAD_PEN = 44; // penumbra radius of the leading spot
const FOL_UMBRA = 12.5; // umbra radius of the following spot
const FOL_PEN = 29; // penumbra radius of the following spot
const DAY_SPAN = 12.7; // rotation days spanned by the visible half disc
const LOOP_MS = 7200; // length of one transit loop
const GRAN_MS = 3400; // granulation crossfade period
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cmEl = document.querySelector('[data-cm]');
const dayEl = document.querySelector('[data-day]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DEG = Math.PI / 180;
const SIN_LAT = Math.sin(LAT_DEG * DEG);
const COS_LAT = Math.cos(LAT_DEG * DEG);
const THETA0 = CM_AT_FIRST - (RATE * FIRST_MS) / 1000;

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 200;
let sc = 1;
let chordY = 0;
let texA = null;
let texB = null;
let stars = null;
let glowGrad = null;
let fontsReady = false;
let t0 = null;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function granules(g, size, seed, count, tone) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const rr = Math.sqrt(r()) * R * 0.965;
    const x = size / 2 + Math.cos(a) * rr;
    const y = size / 2 + Math.sin(a) * rr;
    const w = (2.2 + 4.6 * r()) * sc;
    const rot = r() * Math.PI;
    g.fillStyle = tone.dark;
    g.beginPath();
    g.ellipse(x + w * 0.3, y + w * 0.34, w * 1.25, w * 1.02, rot, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = tone.light;
    g.beginPath();
    g.ellipse(x, y, w, w * 0.82, rot, 0, Math.PI * 2);
    g.fill();
  }
}

function buildTextures() {
  const size = Math.ceil(2 * R + 44);
  const TS = 2;
  texA = document.createElement('canvas');
  texA.width = size * TS;
  texA.height = size * TS;
  const a = texA.getContext('2d');
  a.setTransform(TS, 0, 0, TS, 0, 0);
  a.beginPath();
  a.arc(size / 2, size / 2, R, 0, Math.PI * 2);
  a.clip();
  const base = a.createRadialGradient(size / 2, size / 2, R * 0.1, size / 2, size / 2, R);
  base.addColorStop(0, '#fff4d6');
  base.addColorStop(0.5, '#ffe3a6');
  base.addColorStop(0.78, '#ffca7c');
  base.addColorStop(1, '#f2a452');
  a.fillStyle = base;
  a.fillRect(0, 0, size, size);
  granules(a, size, 7, Math.round(2300 * sc * sc), { dark: 'rgba(168,74,16,0.30)', light: 'rgba(255,246,219,0.34)' });
  const r = rng(21);
  for (let i = 0; i < 64; i++) {
    const ang = r() * Math.PI * 2;
    const rr = R * (0.84 + 0.12 * r());
    a.fillStyle = 'rgba(255,241,196,0.4)';
    a.beginPath();
    a.arc(size / 2 + Math.cos(ang) * rr, size / 2 + Math.sin(ang) * rr, (2.5 + 3 * r()) * sc, 0, Math.PI * 2);
    a.fill();
  }
  const limb = a.createRadialGradient(size / 2, size / 2, R * 0.6, size / 2, size / 2, R);
  limb.addColorStop(0, 'rgba(150,60,8,0)');
  limb.addColorStop(0.72, 'rgba(150,60,8,0.12)');
  limb.addColorStop(1, 'rgba(122,44,6,0.52)');
  a.fillStyle = limb;
  a.fillRect(0, 0, size, size);
  // Boiling overlay: a second granulation field on transparent ground, cross-faded per frame.
  texB = document.createElement('canvas');
  texB.width = size * TS;
  texB.height = size * TS;
  const b = texB.getContext('2d');
  b.setTransform(TS, 0, 0, TS, 0, 0);
  b.beginPath();
  b.arc(size / 2, size / 2, R * 0.985, 0, Math.PI * 2);
  b.clip();
  granules(b, size, 99, Math.round(1700 * sc * sc), { dark: 'rgba(150,60,12,0.26)', light: 'rgba(255,248,224,0.30)' });
}

function buildStars() {
  stars = document.createElement('canvas');
  stars.width = Math.round(W * DPR);
  stars.height = Math.round(H * DPR);
  const g = stars.getContext('2d');
  g.scale(DPR, DPR);
  g.fillStyle = '#07080d';
  g.fillRect(0, 0, W, H);
  const r = rng(5);
  for (let i = 0; i < 150; i++) {
    const x = r() * W;
    const y = r() * H;
    g.fillStyle = 'rgba(210,220,240,' + (0.12 + 0.4 * r() * r()).toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, 0.6 + 1.1 * r(), 0, Math.PI * 2);
    g.fill();
  }
  const v = g.createRadialGradient(W * 0.68, H * 0.52, Math.min(W, H) * 0.22, W * 0.68, H * 0.52, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgba(3,4,8,0)');
  v.addColorStop(1, 'rgba(3,4,8,0.8)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.max(80, Math.min(H * 0.365, W * 0.27));
  sc = R / 260;
  cx = W * 0.68;
  cy = H * 0.52;
  chordY = cy - R * SIN_LAT;
  buildTextures();
  buildStars();
  glowGrad = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.24);
  glowGrad.addColorStop(0, 'rgba(255,158,60,0)');
  glowGrad.addColorStop(0.3, 'rgba(255,158,60,0.18)');
  glowGrad.addColorStop(1, 'rgba(255,158,60,0)');
}

function spotPos(thetaDeg) {
  const t = thetaDeg * DEG;
  const z = COS_LAT * Math.cos(t);
  if (z <= 0.02) return null;
  return { x: cx + R * COS_LAT * Math.sin(t), y: cy - R * SIN_LAT, z: z, rs: Math.max(0.1, z) };
}

function drawSpot(p, umbraR, penR) {
  ctx.save();
  ctx.globalAlpha = 0.45 + 0.55 * p.z;
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.y - cy, p.x - cx));
  ctx.scale(p.rs, 1);
  const g = ctx.createRadialGradient(0, 0, umbraR * 0.2, 0, 0, penR);
  g.addColorStop(0, 'rgba(74,40,16,0.9)');
  g.addColorStop(0.55, 'rgba(74,40,16,0.5)');
  g.addColorStop(1, 'rgba(74,40,16,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, penR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,26,10,0.4)';
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * umbraR * 0.95, Math.sin(a) * umbraR * 0.95);
    ctx.lineTo(Math.cos(a) * penR * 0.9, Math.sin(a) * penR * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b170b';
  ctx.beginPath();
  ctx.arc(0, 0, umbraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,7,3,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, umbraR * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function chip(x, y, text, dark) {
  ctx.font = dark ? '500 10px "Inter Var"' : '600 11px "Inter Var"';
  if ('letterSpacing' in ctx) ctx.letterSpacing = dark ? '1.5px' : '0.5px';
  const w = ctx.measureText(text).width;
  const bw = Math.max(8, w + 18);
  const bh = 21;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, y, bw, bh, 10);
  ctx.fillStyle = dark ? 'rgba(26,15,8,0.82)' : 'rgba(255,246,224,0.92)';
  ctx.fill();
  if (!dark) {
    ctx.strokeStyle = 'rgba(90,40,10,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = dark ? '#f4e3c2' : '#4a2408';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + bh / 2 + 0.5);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  return bw;
}

function render(now) {
  const t = t0 == null ? 0 : Math.max(0, now - t0);
  const tt = t % LOOP_MS;
  const thetaRaw = THETA0 + (RATE * tt) / 1000;
  const theta = Math.min(HOLD_DEG, thetaRaw);
  const day = Math.max(0, Math.min(1, (theta + 90) / 180)) * DAY_SPAN;

  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, W, H);
  if (stars) ctx.drawImage(stars, 0, 0, W, H);

  const size = texA ? texA.width / 2 : 0;
  if (texA) ctx.drawImage(texA, cx - size / 2, cy - size / 2, size, size);
  if (texB) {
    const phase = (tt % (GRAN_MS * 2)) / GRAN_MS;
    const x = phase < 1 ? phase : 2 - phase;
    const w = x * x * (3 - 2 * x);
    ctx.globalAlpha = 0.8 * w;
    ctx.drawImage(texB, cx - size / 2, cy - size / 2, size, size);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = glowGrad;
  ctx.fillRect(cx - R * 1.35, cy - R * 1.35, R * 2.7, R * 2.7);

  // Spots, clipped to the disc so a half-set penumbra never bleeds past the limb.
  const lead = spotPos(theta + SEP_DEG / 2);
  const fol = spotPos(theta - SEP_DEG / 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  if (lead) drawSpot(lead, LEAD_UMBRA * sc, LEAD_PEN * sc);
  if (fol) drawSpot(fol, FOL_UMBRA * sc, FOL_PEN * sc);
  ctx.restore();

  // Latitude track with ticks at the two spots and the apparent separation.
  ctx.setLineDash([5, 8]);
  ctx.strokeStyle = 'rgba(70,30,10,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - R * COS_LAT, chordY);
  ctx.lineTo(cx + R * COS_LAT, chordY);
  ctx.stroke();
  ctx.setLineDash([]);
  const tick = (p) => {
    if (!p) return;
    ctx.fillStyle = 'rgba(60,28,8,0.6)';
    ctx.fillRect(p.x - 1, chordY - 6, 2, 12);
  };
  tick(lead);
  tick(fol);

  if (lead && fol && fontsReady) {
    const sepPx = Math.abs(lead.x - fol.x);
    const midX = Math.max(cx - R + 60, Math.min(cx + R - 60, (lead.x + fol.x) / 2));
    chip(midX, chordY + LEAD_PEN * sc + 20, 'APPARENT SEP ' + ((sepPx / R) * 57.29578).toFixed(1) + '\u00b0', false);
    // Leader labels ride with the spots and fade out as the pair closes on the limb.
    const alpha = Math.min(1, Math.max(0, (sepPx - 34) / 30));
    if (alpha > 0.05) {
      ctx.globalAlpha = alpha;
      const label = (p, text, pen) => {
        if (!p) return;
        const bx = Math.max(cx - R + 12, Math.min(cx + R - 92, p.x));
        chip(bx, chordY - pen * sc - 36, text, true);
        ctx.strokeStyle = 'rgba(24,14,8,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx, chordY - pen * sc - 15);
        ctx.lineTo(p.x, chordY - pen * sc - 4);
        ctx.stroke();
      };
      label(lead, 'LEADING', LEAD_PEN);
      label(fol, 'FOLLOWING', FOL_PEN);
      ctx.globalAlpha = 1;
    }
  }

  ctx.strokeStyle = 'rgba(255,217,138,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 0.5, 0, Math.PI * 2);
  ctx.stroke();

  const absT = Math.abs(theta);
  cmEl.textContent = absT < 1 ? 'on CM' : absT.toFixed(1) + '\u00b0 ' + (theta < 0 ? 'E' : 'W');
  dayEl.textContent = day.toFixed(1) + ' of ' + DAY_SPAN.toFixed(1);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();

document.fonts.ready.then(() => {
  fontsReady = true;
  if (t0 == null) t0 = performance.now();
});
requestAnimationFrame(frame);
