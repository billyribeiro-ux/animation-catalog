/**
 * GPS range-circle intersect — three satellite range circles widen across a dark street map
 * at their own rates. Where two rims agree, the lens between them brightens; when the third
 * rim reaches the crossing, the fix blooms there, the positioned headline resolves out of
 * noise at the intersection, and the coordinate readout settles beside it. Every range and
 * coordinate is derived from the drawn radii, so the readouts always agree with the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const M_PER_PX = 6; // map scale: metres per pixel; drives the ranges and the scale bar
const SCALE_BAR_M = 500;
const SATS = [
  { id: 'SAT 07', ax: 0.24, ay: 0.38, t0: 0.0, t1: 3.0, col: '111,178,255' },
  { id: 'SAT 19', ax: 0.76, ay: 0.3, t0: 0.15, t1: 3.15, col: '255,192,107' },
  { id: 'SAT 23', ax: 0.55, ay: 0.84, t0: 0.3, t1: 4.3, col: '140,224,160' },
];
const FIX = { x: 0.58, y: 0.52 }; // the crossing the three rims arrive at
const BLOOM_AT = 4.3; // second the third rim reaches the crossing
const RESOLVE = [4.15, 4.45]; // the headline settles between these seconds
const PLATE_IN = 4.0; // the headline plate fades in
const HOLD = 3.6; // seconds the locked fix holds before the log resets
const FADE_OUT = 0.7;
const BLANK = 0.8;
const LOOP = BLOOM_AT + HOLD + FADE_OUT + BLANK;
const HEADLINE = ['MERIDIAN', 'COURT'];
const FINAL = { lat: 51.4778, lon: -0.0014 };
const POISE = ['G', 'P', 'K', 'X', 'V', 'R', 'W', '#'];
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const fmt = (v) => String(Math.round(v / 10) * 10).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 320;
let H = 240;
let mapC = null;
const satFull = [];

function buildMap() {
  mapC = document.createElement('canvas');
  mapC.width = Math.round(W * DPR);
  mapC.height = Math.round(H * DPR);
  const m = mapC.getContext('2d');
  m.setTransform(DPR, 0, 0, DPR, 0, 0);
  m.fillStyle = '#0a0f16';
  m.fillRect(0, 0, W, H);

  // River down the left side.
  m.lineCap = 'round';
  m.lineWidth = 104;
  m.strokeStyle = 'rgba(122,170,220,0.07)';
  m.beginPath();
  m.moveTo(-60, -40);
  m.bezierCurveTo(W * 0.12, H * 0.25, W * 0.04, H * 0.55, W * 0.1, H + 40);
  m.stroke();
  m.lineWidth = 92;
  m.strokeStyle = '#0d1520';
  m.stroke();

  // Park block.
  m.save();
  m.translate(W * 0.68, H * 0.76);
  m.rotate(-0.35);
  m.fillStyle = '#0d1913';
  m.fillRect(-110, -66, 220, 132);
  m.strokeStyle = 'rgba(140,215,175,0.10)';
  m.lineWidth = 1;
  m.strokeRect(-110, -66, 220, 132);
  m.restore();

  // Street grid.
  const r = rng(11);
  m.lineWidth = 1;
  m.strokeStyle = 'rgba(150,185,225,0.10)';
  for (let x = 70; x < W - 40; x += 84 + r() * 26) {
    const x2 = x + (r() - 0.5) * 20;
    m.beginPath();
    m.moveTo(x, 0);
    m.lineTo(x2, H);
    m.stroke();
  }
  for (let y = 64; y < H - 30; y += 78 + r() * 22) {
    const y2 = y + (r() - 0.5) * 16;
    m.beginPath();
    m.moveTo(0, y);
    m.lineTo(W, y2);
    m.stroke();
  }
  // Avenues and the meridian alley that runs under the fix.
  m.strokeStyle = 'rgba(170,200,235,0.15)';
  m.lineWidth = 2.5;
  for (const ax of [W * 0.29, W * 0.63]) {
    m.beginPath();
    m.moveTo(ax, 0);
    m.lineTo(ax + 10, H);
    m.stroke();
  }
  m.beginPath();
  m.moveTo(0, H * 0.42);
  m.lineTo(W, H * 0.42 + 8);
  m.stroke();
  m.strokeStyle = 'rgba(170,200,235,0.12)';
  m.lineWidth = 2;
  m.beginPath();
  m.moveTo(20, H * 0.92);
  m.lineTo(W - 30, H * 0.1);
  m.stroke();
  m.strokeStyle = 'rgba(230,240,255,0.20)';
  m.lineWidth = 2.5;
  m.beginPath();
  m.moveTo(FIX.x * W - 150, FIX.y * H + 70);
  m.lineTo(FIX.x * W + 120, FIX.y * H - 60);
  m.stroke();
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildMap();
  SATS.forEach((s, i) => {
    satFull[i] = Math.hypot((s.ax - FIX.x) * W, (s.ay - FIX.y) * H);
  });
}
new ResizeObserver(layout).observe(stage);
layout();

function plate(x, y, w, h, alpha) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = `rgba(9,15,23,${0.88 * alpha})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${0.16 * alpha})`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const settleT = BLOOM_AT + HOLD;
  const fade = t > settleT ? Math.max(0, 1 - (t - settleT) / FADE_OUT) : 1;
  const fixX = FIX.x * W;
  const fixY = FIX.y * H;

  ctx.drawImage(mapC, 0, 0, W, H);

  // --- Range circles: additive fills brighten every overlap -----------------------------------
  for (let i = 0; i < SATS.length; i++) {
    const s = SATS[i];
    const u = clamp01((t - s.t0) / (s.t1 - s.t0));
    const r = satFull[i] * easeOut(u);
    if (r < 2 || fade <= 0) continue;
    const cx = s.ax * W;
    const cy = s.ay * H;
    ctx.globalCompositeOperation = 'screen';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${s.col},${0.07 * fade})`;
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${s.col},${0.5 * fade})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // The leading arc: the growing front of the circle.
    const a = nowMs * 0.0008 + i * 2.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a - 0.28, a + 0.28);
    ctx.strokeStyle = `rgba(${s.col},${0.95 * fade})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // --- Satellite anchors, leaders and range chips ----------------------------------------------
  for (let i = 0; i < SATS.length; i++) {
    const s = SATS[i];
    const u = clamp01((t - s.t0) / (s.t1 - s.t0));
    const r = satFull[i] * easeOut(u);
    const ax = s.ax * W;
    const ay = s.ay * H;
    const below = s.ay > 0.5;
    ctx.font = '600 12px Inter, sans-serif';
    const w1 = ctx.measureText(s.id).width;
    ctx.font = '500 13px Inter, sans-serif';
    const w2 = ctx.measureText(`   ${fmt(r * M_PER_PX)} m`).width;
    const cw = w1 + w2 + 34;
    const ch = 34;
    const cx0 = Math.min(ax + 16, W - cw - 20);
    const cy0 = below ? ay + 16 : ay - 16 - ch;
    if (fade > 0) {
      ctx.strokeStyle = `rgba(${s.col},${0.45 * fade})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(cx0 + 8, below ? cy0 : cy0 + ch);
      ctx.stroke();
      plate(cx0, cy0, cw, ch, fade);
      ctx.textBaseline = 'middle';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillStyle = `rgba(232,240,250,${fade})`;
      ctx.fillText(s.id, cx0 + 26, cy0 + ch / 2 + 1);
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillStyle = `rgba(150,175,200,${fade})`;
      ctx.fillText(`   ${fmt(r * M_PER_PX)} m`, cx0 + 26 + w1, cy0 + ch / 2 + 1);
    }
    ctx.beginPath();
    ctx.arc(ax, ay, 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${s.col},${0.4 + 0.6 * fade})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${s.col},${0.35 + 0.4 * fade})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // --- The fix plate: leader, resolved headline, coordinates -----------------------------------
  ctx.font = '700 80px Inter, sans-serif';
  const lh = 88;
  const wMax = Math.max(...HEADLINE.map((l) => ctx.measureText(l).width));
  const padX = 28;
  const plateW = Math.min(wMax + padX * 2, W - 40);
  const plateH = 24 + lh * 2 + 12;
  let plateX = fixX + 34;
  if (plateX + plateW > W - 16) plateX = W - 16 - plateW;
  const plateY = Math.max(56, fixY - plateH / 2);

  const coordsFont = '500 15px Inter, sans-serif';
  ctx.font = '700 11px Inter, sans-serif';
  const label = t >= RESOLVE[1] ? 'FIX' : 'SOLVING';
  const labelW = ctx.measureText(`${label}   `).width;
  const lock = clamp01((t - RESOLVE[0]) / (RESOLVE[1] - RESOLVE[0]));
  const wob = (f) => Math.sin(t * 2.2 + f) * 0.6 + Math.sin(t * 4.9 + f * 2.7) * 0.4;
  const lat = FINAL.lat + wob(1) * 0.06 * (1 - lock);
  const lon = FINAL.lon - wob(2) * 0.05 * (1 - lock);
  const coordText = `${lat.toFixed(4)}° N · ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? 'W' : 'E'}`;
  ctx.font = coordsFont;
  const coordW = ctx.measureText(coordText).width;
  const chipW = labelW + coordW + 30;
  const chipX = Math.min(plateX, W - chipW - 20);
  const chipY = plateY + plateH + 10;

  const tPlate = clamp01((t - PLATE_IN) / 0.22);
  if (tPlate > 0 && fade > 0) {
    const alpha = tPlate * fade;
    ctx.strokeStyle = `rgba(255,106,77,${0.8 * alpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fixX, fixY);
    ctx.lineTo(plateX, fixY);
    ctx.stroke();
    plate(plateX, plateY, plateW, plateH, alpha);
    let ci = 0;
    const totalChars = HEADLINE.join('').length;
    HEADLINE.forEach((lineText, li) => {
      let x = plateX + padX;
      const y = plateY + 24 + lh * li + 62;
      for (const chr of lineText) {
        const rt = RESOLVE[0] + (ci / (totalChars - 1)) * (RESOLVE[1] - RESOLVE[0]);
        ctx.font = '700 80px Inter, sans-serif';
        if (t >= rt) {
          ctx.fillStyle = `rgba(242,247,255,${alpha})`;
          ctx.fillText(chr, x, y);
        } else {
          ctx.fillStyle = `rgba(128,156,194,${0.9 * alpha})`;
          ctx.fillText(POISE[(Math.floor(nowMs / 70) + ci * 3) % POISE.length], x, y);
        }
        x += ctx.measureText(chr).width;
        ci++;
      }
    });
  }

  if (fade > 0) {
    plate(chipX, chipY, chipW, 36, fade);
    ctx.textBaseline = 'middle';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillStyle = t >= RESOLVE[1] ? `rgba(255,138,102,${fade})` : `rgba(255,192,107,${fade})`;
    ctx.fillText(`${label}   `, chipX + 15, chipY + 19);
    ctx.font = coordsFont;
    ctx.fillStyle = `rgba(223,233,244,${fade})`;
    ctx.fillText(coordText, chipX + 15 + labelW, chipY + 19);
  }

  // --- The blooming fix ------------------------------------------------------------------------
  if (t >= BLOOM_AT && fade > 0) {
    const tb = t - BLOOM_AT;
    const u0 = clamp01(tb / 0.7);
    if (u0 < 1) {
      ctx.beginPath();
      ctx.arc(fixX, fixY, 8 + u0 * 84, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,106,77,${(1 - u0) * 0.9 * fade})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    const ph = (tb % 2.4) / 2.4;
    ctx.beginPath();
    ctx.arc(fixX, fixY, 12 + ph * 44, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,106,77,${(1 - ph) * 0.5 * fade})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,106,77,${0.95 * fade})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(fixX + Math.cos(a) * 10, fixY + Math.sin(a) * 10);
      ctx.lineTo(fixX + Math.cos(a) * 22, fixY + Math.sin(a) * 22);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(fixX, fixY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,106,77,${fade})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fixX, fixY, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,240,230,${fade})`;
    ctx.fill();
  }

  // --- Compass and scale bar -------------------------------------------------------------------
  ctx.textBaseline = 'alphabetic';
  const ncx = W - 64;
  const ncy = 66;
  ctx.strokeStyle = 'rgba(200,220,240,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ncx, ncy + 16);
  ctx.lineTo(ncx, ncy - 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,220,240,0.85)';
  ctx.beginPath();
  ctx.moveTo(ncx, ncy - 20);
  ctx.lineTo(ncx - 4.5, ncy - 10);
  ctx.lineTo(ncx + 4.5, ncy - 10);
  ctx.closePath();
  ctx.fill();
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(160,185,210,0.9)';
  ctx.fillText('N', ncx, ncy + 32);
  const barLen = SCALE_BAR_M / M_PER_PX;
  const bx = W - 40 - barLen;
  const by = H - 40;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(200,220,240,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + barLen, by);
  ctx.moveTo(bx, by - 5);
  ctx.lineTo(bx, by + 5);
  ctx.moveTo(bx + barLen, by - 5);
  ctx.lineTo(bx + barLen, by + 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(160,185,210,0.9)';
  ctx.fillText(`${SCALE_BAR_M} m`, bx + barLen / 2, by - 10);
  ctx.textAlign = 'left';
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
