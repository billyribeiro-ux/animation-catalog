/**
 * Doorframe growth record. A kitchen doorframe keeps height marks year by year: scroll climbs
 * the record — pencil marks and dated initials rise the painted jamb, a hand lays a fresh
 * graphite mark mid-stroke, the linen measuring ribbon unrolls and a brass clip rides it up
 * until the last mark nears the lintel. Every frame is a pure function of scroll progress,
 * and the readout chip is computed from the same state as the drawing, so they always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560;           // scroll track length, in viewports
const SCALE_TOP_CM = 200;       // height the ribbon scale spans, in cm
const MARKS = [
  { year: 1998, cm: 78, who: 'M' },
  { year: 2001, cm: 104, who: 'M' },
  { year: 2009, cm: 131, who: 'M + A' },
  { year: 2016, cm: 157, who: 'A' },
  { year: 2024, cm: 186, who: 'M' },
];
const DRAW_AT = [-0.30, -0.16, 0.30, 0.44, 0.84]; // scroll progress when each mark starts
const DRAW_LEN = 0.12;          // scroll span each mark takes to be drawn
const UNROLL = [0.16, 0.30];    // the ribbon unrolls over this span
const CLIP_RIDE = [0.62, 0.90]; // the brass clip slides to the newest height over this span
// -----------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const FLOOR_Y = 640;
const LINTEL_BOT = 108;
const PX_PER_CM = (FLOOR_Y - LINTEL_BOT) / SCALE_TOP_CM;
const OPEN = { x0: 590, x1: 1180 };
const JAMB = 50;
const yForCm = (cm) => FLOOR_Y - cm * PX_PER_CM;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipMarks = document.querySelector('[data-marks]');
const chipTop = document.querySelector('[data-top]');
const chipFill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const view = { s: 1, tx: 0, ty: 0, w: 1, h: 1 };

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = Math.max(0.2, Math.min(w / DESIGN_W, h / DESIGN_H));
  view.s = s;
  view.tx = (w - DESIGN_W * s) / 2;
  view.ty = (h - DESIGN_H * s) / 2;
  view.w = w;
  view.h = h;
}

function progress() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || doc.scrollTop || 0) / max);
}

function drawWallLight() {
  const g = ctx.createLinearGradient(0, 0, 780, 0);
  g.addColorStop(0, 'rgba(255, 243, 214, 0.8)');
  g.addColorStop(0.5, 'rgba(255, 243, 214, 0.28)');
  g.addColorStop(1, 'rgba(255, 243, 214, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 780, FLOOR_Y);
  // skirting boards left and right of the doorway
  ctx.fillStyle = '#d9cbae';
  ctx.fillRect(0, 612, OPEN.x0 - JAMB, 28);
  ctx.fillRect(OPEN.x1 + JAMB, 612, DESIGN_W - OPEN.x1 - JAMB, 28);
  ctx.fillStyle = 'rgba(84, 66, 44, 0.18)';
  ctx.fillRect(0, 612, OPEN.x0 - JAMB, 3);
  ctx.fillRect(OPEN.x1 + JAMB, 612, DESIGN_W - OPEN.x1 - JAMB, 3);
}

function drawOpening() {
  const g = ctx.createLinearGradient(0, LINTEL_BOT, 0, FLOOR_Y);
  g.addColorStop(0, '#3a342c');
  g.addColorStop(1, '#211d18');
  ctx.fillStyle = g;
  ctx.fillRect(OPEN.x0, LINTEL_BOT, OPEN.x1 - OPEN.x0, FLOOR_Y - LINTEL_BOT);
  // a hanging coat in the far hall
  ctx.fillStyle = '#3d3830';
  ctx.beginPath();
  ctx.roundRect(1056, 210, 72, 208, 18);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1092, 200, 16, 0, Math.PI * 2);
  ctx.fill();
  // threshold
  ctx.fillStyle = '#8a6a48';
  ctx.fillRect(OPEN.x0 - 4, FLOOR_Y - 8, OPEN.x1 - OPEN.x0 + 8, 12);
}

function drawJambs() {
  ctx.fillStyle = '#f2ecdf';
  ctx.fillRect(OPEN.x0 - JAMB, 56, JAMB, FLOOR_Y - 56);
  ctx.fillRect(OPEN.x1, 56, JAMB, FLOOR_Y - 56);
  ctx.fillRect(OPEN.x0 - JAMB - 10, 56, OPEN.x1 - OPEN.x0 + JAMB * 2 + 20, 52);
  // wood grain
  ctx.strokeStyle = 'rgba(96, 80, 58, 0.10)';
  ctx.lineWidth = 1;
  for (const x of [OPEN.x0 - JAMB + 12, OPEN.x0 - 18, OPEN.x1 + 16, OPEN.x1 + JAMB - 12]) {
    ctx.beginPath();
    ctx.moveTo(x, 62);
    ctx.lineTo(x + 4, FLOOR_Y);
    ctx.stroke();
  }
  // inner edge shadow
  ctx.fillStyle = 'rgba(70, 56, 38, 0.22)';
  ctx.fillRect(OPEN.x0 - 3, LINTEL_BOT, 3, FLOOR_Y - LINTEL_BOT);
  ctx.fillRect(OPEN.x1, LINTEL_BOT, 3, FLOOR_Y - LINTEL_BOT);
  ctx.fillRect(OPEN.x0 - JAMB - 10, LINTEL_BOT, OPEN.x1 - OPEN.x0 + JAMB * 2 + 20, 3);
  // paint layers chipped through: sage, dusty pink, old cream under the white
  const chips = [
    [596, 150, 22, 30, '#a3b096'],
    [604, 318, 30, 44, '#d3a096'],
    [598, 470, 24, 26, '#a3b096'],
    [616, 560, 18, 34, '#e6d9b8'],
    [1192, 200, 26, 38, '#d3a096'],
    [1200, 430, 20, 30, '#a3b096'],
    [1196, 585, 26, 22, '#d3a096'],
    [700, 62, 60, 22, '#a3b096'],
    [980, 64, 44, 24, '#e6d9b8'],
  ];
  for (const [x, y, w, h, col] of chips) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
  }
}

function drawFloor() {
  ctx.fillStyle = '#b3895c';
  ctx.fillRect(0, FLOOR_Y, DESIGN_W, DESIGN_H - FLOOR_Y);
  ctx.fillStyle = 'rgba(60, 40, 22, 0.16)';
  ctx.fillRect(0, 664, DESIGN_W, 2);
  ctx.fillRect(0, 690, DESIGN_W, 2);
  ctx.fillStyle = 'rgba(60, 40, 22, 0.22)';
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 150 + (i % 2) * 60;
    ctx.fillRect(x, FLOOR_Y, 3, 24);
    ctx.fillRect(x + 75, 666, 3, 22);
    ctx.fillRect(x + 30, 692, 3, 28);
  }
  ctx.fillStyle = 'rgba(46, 30, 16, 0.18)';
  ctx.fillRect(0, DESIGN_H - 26, DESIGN_W, 26);
  // morning light pool on the boards
  ctx.fillStyle = 'rgba(255, 236, 196, 0.34)';
  ctx.beginPath();
  ctx.moveTo(96, FLOOR_Y);
  ctx.lineTo(432, FLOOR_Y);
  ctx.lineTo(548, DESIGN_H);
  ctx.lineTo(176, DESIGN_H);
  ctx.closePath();
  ctx.fill();
}

function ticksAndNumbers(x, w, y0, y1) {
  ctx.strokeStyle = 'rgba(90, 70, 44, 0.7)';
  ctx.lineWidth = 1;
  for (let cm = 0; cm <= SCALE_TOP_CM; cm += 10) {
    const y = yForCm(cm);
    if (y < y0 + 2 || y > y1 - 2) continue;
    const major = cm % 50 === 0;
    ctx.beginPath();
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + (major ? 13 : 8), y);
    ctx.stroke();
    if (major && cm > 0) {
      ctx.fillStyle = '#4c4030';
      ctx.font = '500 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cm), x + 15, cm % 100 === 0 ? y - 7 : y);
    }
  }
  ctx.fillStyle = 'rgba(178, 62, 48, 0.85)';
  for (let cm = 100; cm <= SCALE_TOP_CM; cm += 100) {
    const y = yForCm(cm);
    if (y >= y0 && y <= y1) ctx.fillRect(x + 1, y - 1, w - 4, 2);
  }
}

function drawRibbon(p) {
  const tapeX = 1140;
  const tapeW = 36;
  const nailY = 150;
  const fullLen = FLOOR_Y - nailY - 8;
  ctx.fillStyle = '#54473a';
  ctx.beginPath();
  ctx.arc(tapeX + tapeW / 2, nailY - 6, 4, 0, Math.PI * 2);
  ctx.fill();
  const f = smooth(UNROLL[0], UNROLL[1], p);
  if (f < 1) {
    // furled on its nail, straightening as it unrolls
    const len = lerp(110, fullLen, f);
    const rollY = nailY + len;
    ctx.save();
    ctx.beginPath();
    ctx.rect(tapeX, nailY, tapeW, len - 14);
    ctx.clip();
    ctx.fillStyle = '#ecdcbd';
    ctx.fillRect(tapeX, nailY, tapeW, len);
    ticksAndNumbers(tapeX, tapeW, nailY, nailY + len);
    ctx.restore();
    ctx.save();
    ctx.translate(tapeX + tapeW / 2, rollY - 12);
    ctx.fillStyle = '#e2d2ac';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 98, 64, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0.4, 5.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 2.1, 7.1);
    ctx.stroke();
    ctx.restore();
  } else {
    // stretched taut from the nail to the floor
    ctx.fillStyle = '#ecdcbd';
    ctx.fillRect(tapeX, nailY, tapeW, fullLen);
    ticksAndNumbers(tapeX, tapeW, nailY, nailY + fullLen);
    // brass clip riding the tape to the newest height
    const cm = lerp(150, 186, smooth(CLIP_RIDE[0], CLIP_RIDE[1], p));
    const cy = yForCm(cm);
    ctx.fillStyle = '#b98a3e';
    ctx.beginPath();
    ctx.roundRect(tapeX - 5, cy - 13, tapeW + 10, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#8a6224';
    ctx.fillRect(tapeX - 5, cy - 3, tapeW + 10, 5);
    // paper flag tied at the clip, pointing at it
    const flag = smooth(0.84, 0.92, p);
    if (flag > 0) {
      ctx.globalAlpha = flag;
      ctx.fillStyle = '#f6efdd';
      ctx.beginPath();
      ctx.roundRect(1050, cy - 12, 74, 24, 3);
      ctx.fill();
      ctx.strokeStyle = '#a4916e';
      ctx.lineWidth = 1;
      ctx.strokeRect(1050.5, cy - 11.5, 73, 23);
      ctx.fillStyle = '#332e26';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('186 · 2024', 1087, cy + 1);
      ctx.strokeStyle = '#6b5a40';
      ctx.beginPath();
      ctx.moveTo(1124, cy);
      ctx.lineTo(tapeX, cy);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawMarks(p) {
  const fracs = MARKS.map((m, i) => clamp01((p - DRAW_AT[i]) / DRAW_LEN));
  let newest = -1;
  fracs.forEach((f, i) => {
    if (f >= 1) newest = i;
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  MARKS.forEach((m, i) => {
    const f = fracs[i];
    if (f <= 0) return;
    const y = yForCm(m.cm);
    const fresh = i === newest;
    // subtle horizontal sightline and warm elevation band tying the newest mark to the ribbon
    const isTop = i === (newest >= 0 ? newest : 0);
    if (isTop && f >= 0.35) {
      const bandAlpha = clamp01((f - 0.35) / 0.45);
      const tapeX = 1140;
      ctx.save();
      ctx.globalAlpha = bandAlpha;
      const bandGrad = ctx.createLinearGradient(0, y - 16, 0, y + 16);
      bandGrad.addColorStop(0, 'rgba(234, 217, 189, 0)');
      bandGrad.addColorStop(0.5, 'rgba(234, 217, 189, 0.13)');
      bandGrad.addColorStop(1, 'rgba(234, 217, 189, 0)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(OPEN.x0, y - 16, tapeX - OPEN.x0, 32);
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(234, 217, 189, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(790, y);
      ctx.lineTo(tapeX - 6, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    // graphite on dark paint: a pale silvery line, brighter while fresh
    ctx.globalAlpha = fresh ? 1 : 0.9;
    ctx.strokeStyle = fresh ? '#d2d2d8' : '#a2a2aa';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(594, y);
    ctx.lineTo(594 + 42 * f, y);
    ctx.stroke();
    // graphite sheen
    ctx.globalAlpha = fresh ? 0.75 : 0.5;
    ctx.strokeStyle = '#f6f6fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(595, y - 2.4);
    ctx.lineTo(594 + 42 * f, y - 2.4);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (f > 0.5) {
      ctx.globalAlpha = clamp01((f - 0.5) / 0.35) * (fresh ? 1 : 0.85);
      ctx.fillStyle = '#ead9bd';
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(`${m.who} · ${m.year} · ${m.cm}`, 652, y);
      ctx.globalAlpha = 1;
    }
  });
}

function drawPencil(x, y, deg, len) {
  const a = (deg * Math.PI) / 180;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#d9b078';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(18, -4.5);
  ctx.lineTo(18, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2a28';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(5, -1.6);
  ctx.lineTo(5, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e2a83a';
  ctx.fillRect(18, -4.5, len - 34, 9);
  ctx.fillStyle = 'rgba(140, 90, 20, 0.45)';
  ctx.fillRect(18, 1.2, len - 34, 3.3);
  ctx.fillStyle = '#b9bcc2';
  ctx.fillRect(len - 16, -4.5, 10, 9);
  ctx.fillStyle = '#8e939b';
  ctx.fillRect(len - 16, -4.5, 3, 9);
  ctx.fillRect(len - 9, -4.5, 2, 9);
  ctx.fillStyle = '#cf8f86';
  ctx.beginPath();
  ctx.roundRect(len - 6, -4.5, 6, 9, 3);
  ctx.fill();
  ctx.restore();
}

function drawHand(x, y, deg) {
  const a = (deg * Math.PI) / 180;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#f3ead6';
  ctx.beginPath();
  ctx.roundRect(20, -17, 16, 34, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(150, 120, 80, 0.4)';
  ctx.fillRect(20, -17, 4, 34);
  ctx.fillStyle = '#d9a184';
  ctx.beginPath();
  ctx.roundRect(-17, -16, 36, 32, 12);
  ctx.fill();
  ctx.fillStyle = '#e3b298';
  ctx.beginPath();
  ctx.roundRect(-12, -13, 22, 10, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 70, 50, 0.5)';
  ctx.lineWidth = 1.4;
  for (const fx of [-6, 2, 10]) {
    ctx.beginPath();
    ctx.moveTo(fx, -14);
    ctx.lineTo(fx - 2, 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPencilAndHand(p) {
  const active = MARKS.findIndex((m, i) => {
    const f = clamp01((p - DRAW_AT[i]) / DRAW_LEN);
    return f > 0 && f < 1;
  });
  if (active >= 0) {
    const m = MARKS[active];
    const f = clamp01((p - DRAW_AT[active]) / DRAW_LEN);
    const tipX = 594 + 42 * f;
    const tipY = yForCm(m.cm);
    const deg = -40;
    const rad = (deg * Math.PI) / 180;
    // fresh graphite dust under the tip
    ctx.fillStyle = 'rgba(40, 40, 44, 0.5)';
    for (const [dx, dy] of [[6, 5], [-2, 8], [12, 7], [3, 12]]) {
      ctx.beginPath();
      ctx.arc(tipX + dx, tipY + dy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPencil(tipX, tipY, deg, 130);
    drawHand(tipX + Math.cos(rad) * 62, tipY + Math.sin(rad) * 62, deg);
  } else {
    // resting on the floorboards in the light
    drawPencil(400, 676, 8, 130);
  }
}

function draw(p) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#e9ddc6';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(DPR * view.s, 0, 0, DPR * view.s, DPR * view.tx, DPR * view.ty);
  drawWallLight();
  drawOpening();
  drawJambs();
  drawFloor();
  drawRibbon(p);
  drawMarks(p);
  drawPencilAndHand(p);
}

let chipKey = '';
function updateChip(p) {
  let newest = -1;
  MARKS.forEach((m, i) => {
    if (clamp01((p - DRAW_AT[i]) / DRAW_LEN) >= 1) newest = i;
  });
  const n = Math.max(1, newest + 1);
  const m = MARKS[Math.max(0, newest)];
  const key = `${n}:${m.cm}`;
  if (chipFill) chipFill.style.transform = `scaleX(${p})`;
  if (key === chipKey) return;
  chipKey = key;
  chipMarks.textContent = String(n);
  chipTop.textContent = `Top mark ${m.cm} cm — ${m.year}`;
}

new ResizeObserver(layout).observe(stage);
layout();
function frame() {
  const p = progress();
  draw(p);
  updateChip(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
