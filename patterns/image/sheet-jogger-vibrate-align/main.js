/**
 * Sheet jogger. A crooked paper pile drops onto a jogger table and trembles against its fence
 * with motion-blurred corners until every sheet squares up; then a kraft band drops, straps the
 * ream and the machine winds down. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.5; // seconds for the full cycle
const FADE_AT = 10.8; // the scene fades just before the loop restarts
const DROP_END = 0.7; // the messy pile has landed by this time
const JOG_START = 1.2; // the vibration starts
const JOG_END = 5.2; // by this time the sheets are squared
const AMP_FULL = 7; // px of vibration at 720p
const SHAKE_HZ = 9; // vibration frequency
const AMP_HOLD_END = 5.4; // vibration holds at full until here
const AMP_END = 6.2; // vibration fully wound down here
const BAND_AT = 5.6; // the kraft band starts dropping
const BAND_END = 6.4; // the band is seated
const STRAP_END = 6.55; // the strap has hugged tight
const SHEETS = 44; // sheets in the pile
const SLATE = '#262a31';
const SLATE_LIT = '#3a4049';
const PAPER_TOP = '#fbf7ec';
const PAPER_EDGE = '#d9d2c0';
const NAVY = '#2b57c9';
const KRAFT = '#c69a58';
const KRAFT_DARK = '#a98243';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateOut = document.querySelector('[data-state]');
const pctOut = document.querySelector('[data-pct]');
let W = 2;
let H = 2;

function layout() {
  const hero = document.querySelector('.hero');
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

new ResizeObserver(layout).observe(document.querySelector('.hero'));
layout();
document.fonts.load('600 12px "Inter Var"').catch(() => {});

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (u) => u * u * (3 - 2 * u);
const easeOutCubic = (u) => 1 - (1 - u) ** 3;

// deterministic scatter, one row per sheet
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sheets = Array.from({ length: SHEETS }, () => ({
  dx: (rnd() - 0.5) * 0.08,
  dy: (rnd() - 0.5) * 0.05,
  rot: (rnd() - 0.5) * 0.13,
  wobble: 1 - rnd() * 0.015,
  u: rnd(),
}));

function ampAt(t) {
  if (t < JOG_START) return 0;
  if (t < AMP_HOLD_END) return AMP_FULL;
  return Math.max(0, AMP_FULL * (1 - (t - AMP_HOLD_END) / (AMP_END - AMP_HOLD_END)));
}

function shakeAt(tt, i, amp) {
  if (amp <= 0) return [0, 0];
  const k = Math.min(1, W / 1280) * amp;
  const hit = Math.max(0, Math.sin(TAU * SHAKE_HZ * tt + i * 1.7));
  const x = -hit * k + 0.3 * k * Math.sin(TAU * SHAKE_HZ * tt + i * 0.6);
  const y = 0.35 * k * Math.sin(TAU * SHAKE_HZ * 1.13 * tt + i * 2.1);
  return [x, y];
}

function sheetRect(i, t, amp, scale) {
  const q = easeInOut(clamp01(((t - JOG_START) / (JOG_END - JOG_START)) * 1.4 - sheets[i].u * 0.4));
  const drop = 1 - easeOutCubic(clamp01((t - sheets[i].u * 0.15) / (DROP_END - 0.15)));
  const geom = pileGeometry(scale);
  const [sx, sy] = shakeAt(t, i, amp);
  const depth = 0.6 + (i / SHEETS) * 0.8; // top sheets fan out the most
  const cx = (geom.left + geom.right) / 2 + sheets[i].dx * (1 - q) * depth * W + sx;
  const cy = geom.bot - (i + 0.5) * geom.slot + sheets[i].dy * (1 - q) * H - 0.09 * H * drop + sy;
  return {
    cx,
    cy,
    q,
    rot: sheets[i].rot * (1 - q) * depth,
    w: (geom.right - geom.left) * sheets[i].wobble,
    slot: geom.slot,
  };
}

function pileGeometry(scale) {
  return {
    left: 0.375 * W,
    right: 0.78 * W,
    top: 0.44 * H,
    bot: 0.82 * H,
    slot: Math.max(2.5, (0.38 * H) / SHEETS) * scale,
  };
}

function drawSheet(r, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(r.cx, r.cy);
  ctx.rotate(r.rot);
  const h = Math.max(2, r.slot - 0.9);
  ctx.fillStyle = PAPER_TOP;
  ctx.fillRect(-r.w / 2, -h / 2, r.w, h);
  ctx.fillStyle = PAPER_EDGE;
  ctx.fillRect(-r.w / 2, h / 2 - 1.3, r.w, 1.3);
  ctx.restore();
}

function drawTopFace(i, t, amp, scale) {
  const r = sheetRect(i, t, amp, scale);
  const geom = pileGeometry(scale);
  const d = 0.055 * H;
  const shear = 0.018 * W;
  ctx.save();
  ctx.translate(r.cx, r.cy - Math.max(2, r.slot - 0.9) / 2);
  ctx.rotate(r.rot);
  ctx.beginPath();
  ctx.moveTo(-r.w / 2, 0);
  ctx.lineTo(r.w / 2, 0);
  ctx.lineTo(r.w / 2 + shear, -d);
  ctx.lineTo(-r.w / 2 + shear, -d);
  ctx.closePath();
  ctx.fillStyle = PAPER_TOP;
  ctx.fill();
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (r.w > 120) {
    ctx.save();
    ctx.clip();
    const bw = r.w + shear;
    const x0 = -r.w / 2;
    const y0 = -d;
    // masthead, text lines and a photo block, laid out on the sheet face
    ctx.fillStyle = 'rgba(43, 87, 201, 0.85)';
    ctx.fillRect(x0 + bw * 0.06, y0 + d * 0.16, bw * 0.34, d * 0.16);
    ctx.fillStyle = 'rgba(70, 64, 51, 0.4)';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(x0 + bw * 0.06, y0 + d * (0.44 + k * 0.19), bw * (0.62 - k * 0.1), d * 0.09);
    }
    ctx.fillStyle = KRAFT;
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(x0 + bw * 0.72, y0 + d * 0.16, bw * 0.22, d * 0.66);
    ctx.restore();
  }
  ctx.restore();
  return r;
}

function drawBand(i, t, scale) {
  const geom = pileGeometry(scale);
  const u = easeOutCubic(clamp01((t - BAND_AT) / (BAND_END - BAND_AT)));
  if (u <= 0) return;
  const strap = easeOutCubic(clamp01((t - BAND_END) / (STRAP_END - BAND_END)));
  const cx = (geom.left + geom.right) / 2;
  const bw = (0.105 - 0.007 * strap) * W;
  const topY = geom.top - 0.02 * H;
  const botY = geom.bot + 0.02 * H;
  const y0 = topY + (0.13 * H - topY) * (1 - u);
  const seated = u >= 1;
  const shear = seated ? 0.018 * W : 0;
  ctx.save();
  // front face of the band
  ctx.fillStyle = KRAFT;
  ctx.fillRect(cx - bw / 2, y0, bw, botY - y0);
  ctx.fillStyle = KRAFT_DARK;
  ctx.fillRect(cx - bw / 2, y0, bw * 0.09, botY - y0);
  ctx.fillRect(cx + bw / 2 - bw * 0.09, y0, bw * 0.09, botY - y0);
  // strip lying over the sheet face once seated
  if (seated) {
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2, topY);
    ctx.lineTo(cx + bw / 2, topY);
    ctx.lineTo(cx + bw / 2 + shear, topY - 0.055 * H);
    ctx.lineTo(cx - bw / 2 + shear, topY - 0.055 * H);
    ctx.closePath();
    ctx.fillStyle = KRAFT;
    ctx.fill();
    ctx.strokeStyle = KRAFT_DARK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // label chip on the band face, sized to the text
  if (seated) {
    const fs = Math.max(9, Math.round(0.016 * H));
    ctx.font = `600 ${fs}px "Inter Var", Inter, sans-serif`;
    const lw = ctx.measureText('SQUARED').width + 18;
    if (lw < bw - 10) {
      const lh = fs + 14;
      const lx = cx - lw / 2;
      const ly = (topY + botY) / 2 - lh / 2;
      ctx.fillStyle = '#f4efe2';
      ctx.fillRect(lx, ly, lw, lh);
      ctx.fillStyle = '#1c3fae';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SQUARED', cx, ly + lh / 2 + 0.5);
    }
  }
  ctx.restore();
}

function drawMachine(t, amp, scale) {
  const geom = pileGeometry(scale);
  ctx.save();
  // back guard wall the pile reads against
  ctx.fillStyle = '#343b45';
  ctx.fillRect(0.335 * W, 0.375 * H, 0.47 * W, 0.47 * H);
  ctx.fillStyle = '#2b313b';
  ctx.fillRect(0.335 * W, 0.375 * H, 0.47 * W, 0.012 * H);
  // platform
  ctx.fillStyle = SLATE_LIT;
  ctx.fillRect(0.28 * W, geom.bot - 0.025 * H, 0.62 * W, 0.025 * H);
  ctx.fillStyle = SLATE;
  ctx.fillRect(0.28 * W, geom.bot, 0.62 * W, 0.12 * H);
  // back rail
  ctx.fillStyle = NAVY;
  ctx.fillRect(0.35 * W, 0.4 * H, 0.57 * W, 0.012 * H);
  // pile shadow
  ctx.fillStyle = 'rgba(15, 12, 8, 0.22)';
  ctx.beginPath();
  ctx.ellipse((geom.left + geom.right) / 2, geom.bot + 0.008 * H, (geom.right - geom.left) * 0.52, 0.012 * H, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawFence(t, scale) {
  const geom = pileGeometry(scale);
  ctx.fillStyle = '#1e2530';
  ctx.fillRect(geom.left - 0.013 * W, 0.4 * H, 0.013 * W, geom.bot - 0.4 * H + 0.01 * H);
  ctx.fillStyle = NAVY;
  ctx.fillRect(geom.left - 0.002 * W, 0.4 * H, 0.003 * W, geom.bot - 0.4 * H + 0.01 * H);
}

function drawControls(t, amp) {
  const x0 = 0.87 * W;
  const y0 = 0.88 * H;
  const unit = Math.max(0.8, Math.min(1.3, H / 720));
  ctx.save();
  // motor housing with eccentric weight
  ctx.fillStyle = SLATE_LIT;
  ctx.fillRect(x0, y0 - 0.075 * H, 0.05 * W, 0.075 * H);
  ctx.strokeStyle = SLATE;
  ctx.strokeRect(x0, y0 - 0.075 * H, 0.05 * W, 0.075 * H);
  const ex = x0 + 0.025 * W;
  const ey = y0 - 0.037 * H;
  const ang = amp > 0 ? TAU * SHAKE_HZ * t : 0.8;
  ctx.fillStyle = '#12151a';
  ctx.beginPath();
  ctx.arc(ex, ey, 0.011 * H + 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.arc(ex + Math.cos(ang) * 6 * unit, ey + Math.sin(ang) * 6 * unit, 2.6 * unit, 0, TAU);
  ctx.fill();
  // status lamp: amber while squaring, green once banded
  const banded = t >= BAND_END;
  const lamp = banded ? '#4fae6b' : '#e8a13d';
  ctx.globalAlpha = banded ? 1 : 0.55 + 0.45 * Math.sin(TAU * 2 * t);
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(x0 + 0.01 * W, y0 + 0.035 * H, 4.5 * unit, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // engraved maker line
  ctx.fillStyle = 'rgba(220, 226, 236, 0.55)';
  ctx.font = `500 ${Math.round(10 * unit)}px "Inter Var", Inter, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('JOGMASTER · STATION 2', 0.3 * W, y0 + 0.055 * H);
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ece7da';
  ctx.fillRect(0, 0, W, H);
  const scale = Math.max(0.7, Math.min(1.3, H / 720));
  const amp = ampAt(t);
  const fade = t > FADE_AT ? Math.max(0, 1 - (t - FADE_AT) / (LOOP - FADE_AT)) : 1;
  ctx.save();
  ctx.globalAlpha = fade;

  drawMachine(t, amp, scale);

  // sheets, blurred along the shake while the table vibrates
  let sumQ = 0;
  const trail = amp > 0.6 ? [[t, 0.42], [t - 0.03, 0.26], [t - 0.06, 0.16]] : [[t, 1]];
  for (let i = 0; i < SHEETS - 1; i++) {
    const r = sheetRect(i, t, amp, scale);
    sumQ += r.q;
    for (const [tt, a] of trail) {
      const rr = sheetRect(i, tt, ampAt(tt), scale);
      drawSheet(rr, a);
    }
  }
  const topR = drawTopFace(SHEETS - 1, t, amp, scale);
  sumQ += topR.q;
  for (const [tt, a] of trail) {
    const rr = sheetRect(SHEETS - 1, tt, ampAt(tt), scale);
    drawSheet(rr, a * 0.35);
  }

  drawFence(t, scale);
  drawBand(SHEETS - 1, t, scale);
  drawControls(t, amp);
  ctx.restore();

  // readout derived from the drawn alignment
  const mean = sumQ / SHEETS;
  if (t < JOG_START) {
    stateOut.textContent = 'Loaded';
    pctOut.textContent = '0%';
  } else if (t < BAND_AT) {
    stateOut.textContent = 'Squaring';
    pctOut.textContent = `${Math.round(mean * 100)}%`;
  } else if (t < STRAP_END) {
    stateOut.textContent = 'Banding';
    pctOut.textContent = `${Math.round(mean * 100)}%`;
  } else {
    stateOut.textContent = 'Squared · banded';
    pctOut.textContent = '100%';
  }
}

function frame(nowMs) {
  draw((nowMs / 1000) % LOOP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
