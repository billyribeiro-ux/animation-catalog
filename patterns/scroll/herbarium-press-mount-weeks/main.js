/**
 * Herbarium mounting bench, seen from above. Scroll mounts a season into the archive: pressed
 * specimens lay onto rag sheets one by one — each sheet hovers above its bed, settles, takes
 * its tape straps, then its typed label — until the drawer is full genus by genus and an
 * accession stamp seals the drawer card. Every frame is a pure function of scroll progress;
 * the mounted count is read off the same state the drawing shows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 600;            // scroll track length, in viewports
const LAND_AT = [-0.30, 0.15, 0.31, 0.47, 0.62, 0.78]; // progress when each sheet lands
const FLIGHT = 0.07;             // scroll span a sheet takes to settle onto the bed
const TAPE_AT = 0.05;            // after landing, tape straps go on over 0.05 of scroll
const LABEL_AT = 0.10;           // ... and the typed label follows over 0.05 of scroll
const STAMP_AT = [0.92, 0.97];   // the accession stamp seals the drawer over this span
const SPECIMENS = [
  { name: 'Pteridium aquilinum', place: 'Moor ledge, N. Ridge', date: '14 V 1962', kind: 'fern' },
  { name: 'Silene vulgaris', place: 'Quarry grass, W. Gate', date: '02 VI 1962', kind: 'catchfly' },
  { name: 'Festuca ovina', place: 'Dry bank, Sheep Walk', date: '19 VI 1962', kind: 'grass' },
  { name: 'Plantago lanceolata', place: 'Path side, Low Mead', date: '08 VII 1962', kind: 'ribwort' },
  { name: 'Calluna vulgaris', place: 'Heath top, Old Snipe', date: '26 VIII 1962', kind: 'heather' },
  { name: 'Rumex obtusifolius', place: 'Ditch side, Mill Slack', date: '11 IX 1962', kind: 'dock' },
];
// -----------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const SHEET = { w: 200, h: 272 };
const BED = { x: 576, y: 52, w: 636, h: 588 };
const GAP_X = (BED.w - 3 * SHEET.w) / 4;
const GAP_Y = (BED.h - 2 * SHEET.h) / 3;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const qp = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipCount = document.querySelector('[data-count]');
const chipSub = document.querySelector('[data-sub]');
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

function sheetPos(i) {
  return {
    x: BED.x + GAP_X + (i % 3) * (SHEET.w + GAP_X),
    y: BED.y + GAP_Y + Math.floor(i / 3) * (SHEET.h + GAP_Y),
  };
}

function leaf(x, y, ang, len, wid, col, vein) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.4, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.4, wid, 0, 0);
  ctx.fill();
  if (vein) {
    ctx.strokeStyle = vein;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len - 3, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// pressed specimens, drawn in sheet-local coordinates (200 x 272)
const KINDS = {
  fern() {
    ctx.strokeStyle = '#5d6435';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 186);
    ctx.quadraticCurveTo(88, 110, 104, 44);
    ctx.stroke();
    for (let k = 0; k < 7; k++) {
      const t = 0.12 + k * 0.115;
      const px = qp(96, 88, 104, t);
      const py = qp(186, 110, 44, t);
      const len = 30 - t * 14;
      leaf(px, py, Math.PI - (1.05 - t * 0.3), len, 4.5, k % 2 ? '#6f7a45' : '#7d8750');
      leaf(px, py, 1.05 - t * 0.3, len, 4.5, k % 2 ? '#79843f' : '#6a7440');
    }
  },
  catchfly() {
    ctx.strokeStyle = '#7c8563';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const stems = [[92, 186, 96, 60, 92, 46], [104, 186, 112, 90, 124, 74], [84, 186, 74, 110, 64, 96]];
    for (const [x0, y0, cx, cy, x1, y1] of stems) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
      ctx.fillStyle = '#b98a92';
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.ellipse(x1 + Math.cos(a) * 4.5, y1 + Math.sin(a) * 4.5, 3.4, 2.6, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#8a5a60';
      ctx.beginPath();
      ctx.arc(x1, y1, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    leaf(88, 160, Math.PI - 0.4, 22, 5, '#96a077');
    leaf(100, 146, 0.35, 20, 4.5, '#8a9468');
  },
  grass() {
    ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const bx = 70 + k * 13;
      ctx.strokeStyle = k % 2 ? '#a5975c' : '#8d8148';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx, 188);
      ctx.quadraticCurveTo(bx + (k - 2.5) * 8, 120, bx + (k - 2.5) * 16, 62 + Math.abs(k - 2.5) * 14);
      ctx.stroke();
    }
    // a culm with a seed spike
    ctx.strokeStyle = '#9a8c50';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(104, 188);
    ctx.quadraticCurveTo(108, 120, 118, 70);
    ctx.stroke();
    ctx.fillStyle = '#b39a5e';
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.ellipse(118 + (k % 2 ? 3 : -3), 70 + k * 5, 2.6, 4.4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  ribwort() {
    for (let k = 0; k < 5; k++) {
      const a = -2.2 + k * 0.55;
      leaf(100, 188, a, 62, 13, k % 2 ? '#7a7c52' : '#8f9060', '#5f613e');
    }
    for (const sx of [88, 116]) {
      ctx.strokeStyle = '#6e7048';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, 188);
      ctx.quadraticCurveTo(sx + (sx < 100 ? -6 : 6), 120, sx + (sx < 100 ? -10 : 10), 66);
      ctx.stroke();
      ctx.fillStyle = '#6b5f3a';
      ctx.beginPath();
      ctx.roundRect(sx + (sx < 100 ? -16 : 4), 60, 12, 26, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(52, 46, 26, 0.55)';
      for (let k = 0; k < 8; k++) {
        ctx.fillRect(sx + (sx < 100 ? -14 : 6) + (k % 2) * 5, 64 + k * 2.6, 1.6, 1.6);
      }
    }
  },
  heather() {
    const sprigs = [[86, 190, 78, 96, 70, 52], [104, 190, 104, 100, 108, 48], [120, 190, 126, 110, 132, 66]];
    for (const [x0, y0, cx, cy, x1, y1] of sprigs) {
      ctx.strokeStyle = '#6e543c';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
      ctx.fillStyle = '#7d8750';
      for (let k = 1; k <= 5; k++) {
        const t = k / 6;
        const px = qp(x0, cx, x1, t);
        const py = qp(y0, cy, y1, t);
        ctx.fillRect(px - 2, py - 1, 4, 2.4);
        ctx.fillRect(px + 1, py - 3, 4, 2.4);
      }
      ctx.fillStyle = '#a4643e';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.roundRect(x1 - 4 + k * 4, y1 - 8 + (k % 2) * 5, 4.4, 7, 2);
        ctx.fill();
      }
    }
  },
  dock() {
    leaf(96, 190, -1.25, 82, 30, '#a3562e', '#7d3d1e');
    leaf(104, 190, -0.55, 76, 27, '#b96a38', '#8a4a24');
    leaf(88, 190, -1.85, 62, 22, '#96481f', '#6e3416');
  },
};

function drawLabel(i, alpha) {
  const s = SPECIMENS[i];
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#f8f2e2';
  ctx.beginPath();
  ctx.roundRect(72, 202, 124, 58, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 100, 66, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(72.5, 202.5, 123, 57);
  ctx.fillStyle = '#4a4436';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 7px Inter, sans-serif';
  ctx.fillText('H E R B .   A R N H E M', 80, 215);
  ctx.font = 'italic 400 11px Lora, serif';
  ctx.fillText(s.name, 80, 230);
  ctx.font = '400 8.5px Inter, sans-serif';
  ctx.fillText(s.place, 80, 243);
  ctx.font = '500 7.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`E. Marum · ${s.date}`, 80, 254);
  ctx.globalAlpha = 1;
}

function drawTapes(i, t) {
  ctx.save();
  ctx.scale(t, 1);
  ctx.globalAlpha = t;
  for (const [cx, cy, rot] of [[64, 118, -0.32], [118, 142, 0.24]]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(236, 226, 198, 0.92)';
    ctx.beginPath();
    ctx.roundRect(-32, -4.5, 64, 9, 1.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 132, 96, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawDateStamp(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = '#a5443a';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(0, 0, 74, 15);
  ctx.fillStyle = '#a5443a';
  ctx.font = '700 7.5px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ACC. 16 IX 1962', 6, 8);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawSheet(i, p) {
  const f = clamp01((p - LAND_AT[i]) / FLIGHT);
  if (f <= 0) return;
  const { x, y } = sheetPos(i);
  const lift = 34 * (1 - f);
  const tilt = 0.05 * (1 - f);
  const taped = clamp01((p - LAND_AT[i] - TAPE_AT) / 0.05);
  const labelled = clamp01((p - LAND_AT[i] - LABEL_AT) / 0.05);
  if (f < 1) {
    // the shadow of the sheet still in the air, on the spot it will cover
    ctx.fillStyle = `rgba(40, 34, 22, ${0.1 + 0.18 * (1 - f)})`;
    ctx.beginPath();
    ctx.ellipse(x + SHEET.w / 2, y + SHEET.h / 2 + 4, SHEET.w * 0.52, SHEET.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x + SHEET.w / 2, y + SHEET.h / 2 - lift);
  ctx.rotate(tilt);
  ctx.translate(-SHEET.w / 2, -SHEET.h / 2);
  // rag paper
  ctx.fillStyle = ['#f3ead2', '#f1e7cc', '#f4ecd6'][i % 3];
  ctx.beginPath();
  ctx.roundRect(0, 0, SHEET.w, SHEET.h, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 132, 96, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, SHEET.w - 1, SHEET.h - 1);
  ctx.fillStyle = 'rgba(190, 160, 100, 0.4)';
  ctx.beginPath();
  ctx.arc(30 + (i % 3) * 12, 32, 2.2, 0, Math.PI * 2);
  ctx.arc(172 - (i % 2) * 10, 48, 1.6, 0, Math.PI * 2);
  ctx.fill();
  KINDS[SPECIMENS[i].kind]();
  if (taped > 0) drawTapes(i, taped);
  if (labelled > 0) drawLabel(i, labelled);
  if (i === 0 || i === 3) drawDateStamp(i === 0 ? 24 : 30, 26);
  ctx.restore();
}

function drawDrawer() {
  // cast shadow on the desk
  ctx.fillStyle = 'rgba(18, 22, 14, 0.3)';
  ctx.beginPath();
  ctx.roundRect(574, 54, 668, 652, 10);
  ctx.fill();
  // the drawer: wood frame, cream bed, front band
  ctx.fillStyle = '#8b6f4c';
  ctx.beginPath();
  ctx.roundRect(560, 36, 668, 652, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 44, 26, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(560, 36, 668, 652, 10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 236, 200, 0.14)';
  ctx.fillRect(560, 36, 668, 6);
  ctx.strokeStyle = 'rgba(60, 44, 26, 0.22)';
  ctx.lineWidth = 1;
  for (const y of [120, 300, 480]) {
    ctx.beginPath();
    ctx.moveTo(562, y);
    ctx.lineTo(576, y + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1218, y);
    ctx.lineTo(1226, y - 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#efe5cb';
  ctx.fillRect(BED.x, BED.y, BED.w, BED.h);
  ctx.strokeStyle = 'rgba(70, 54, 32, 0.2)';
  ctx.lineWidth = 14;
  ctx.strokeRect(BED.x + 7, BED.y + 7, BED.w - 14, BED.h - 14);
  // front band: brass pull and the drawer plate
  ctx.fillStyle = '#7a5f3e';
  ctx.fillRect(560, 636, 668, 52);
  ctx.fillStyle = 'rgba(255, 236, 200, 0.12)';
  ctx.fillRect(560, 636, 668, 3);
  ctx.fillStyle = '#b98a3e';
  ctx.beginPath();
  ctx.roundRect(848, 656, 56, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#8a6224';
  ctx.fillRect(848, 663, 56, 3);
  ctx.fillStyle = '#f2ecda';
  ctx.beginPath();
  ctx.roundRect(600, 642, 320, 36, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 70, 44, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(600.5, 642.5, 319, 35);
  ctx.fillStyle = '#4a4436';
  ctx.font = '600 10.5px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HERB. ARNHEM — DRAWER 12 · GENUS P–R', 614, 661);
}

function arcText(text, r, a0, a1, size, flip) {
  ctx.font = `700 ${size}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const n = text.length;
  for (let k = 0; k < n; k++) {
    const a = lerp(a0, a1, k / (n - 1));
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(text[k], 0, 0);
    ctx.restore();
  }
}

function drawStamp(p) {
  const f = smooth(STAMP_AT[0], STAMP_AT[1], p);
  if (f <= 0) return;
  const ease = 1 - (1 - f) * (1 - f);
  ctx.save();
  ctx.translate(985, 661);
  ctx.rotate(-0.18);
  ctx.scale(lerp(1.6, 1, ease), lerp(1.6, 1, ease));
  ctx.globalAlpha = 0.2 + 0.68 * ease;
  ctx.strokeStyle = '#a5443a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#a5443a';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P–R', 0, 0);
  arcText('ACCESSIONED', 21, -Math.PI * 0.86, -Math.PI * 0.14, 6.5, false);
  arcText('1962 · ARNHEM', 21, Math.PI * 0.82, Math.PI * 0.18, 6, true);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawProps() {
  // shadow, then roll of tape
  ctx.fillStyle = 'rgba(18, 22, 14, 0.3)';
  ctx.beginPath();
  ctx.ellipse(122, 672, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9cba6';
  ctx.beginPath();
  ctx.arc(118, 648, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#56614b';
  ctx.beginPath();
  ctx.arc(118, 648, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 74, 48, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(118, 648, 15.5, 0.4, 4.4);
  ctx.stroke();
  // stack of blank labels
  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.translate(246, 652 + k * 7);
    ctx.rotate(-0.05 + k * 0.03);
    ctx.fillStyle = k === 2 ? '#f6efdd' : '#e7dcc0';
    ctx.beginPath();
    ctx.roundRect(-62, -14, 124, 28, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 100, 66, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (k === 2) {
      ctx.strokeStyle = 'rgba(120, 100, 66, 0.4)';
      for (const ly of [-4, 4]) {
        ctx.beginPath();
        ctx.moveTo(-52, ly);
        ctx.lineTo(52, ly);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // tweezers
  ctx.strokeStyle = '#c2c2bd';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(368, 634);
  ctx.lineTo(386, 668);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(398, 630);
  ctx.lineTo(390, 668);
  ctx.stroke();
}

function draw(p) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#525e4a';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(DPR * view.s, 0, 0, DPR * view.s, DPR * view.tx, DPR * view.ty);
  // the desk, with a soft vignette
  const g = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
  g.addColorStop(0, '#5b674f');
  g.addColorStop(1, '#47523f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  const vig = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
  vig.addColorStop(0, 'rgba(20, 24, 14, 0)');
  vig.addColorStop(1, 'rgba(20, 24, 14, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  drawDrawer();
  SPECIMENS.forEach((s, i) => drawSheet(i, p));
  drawProps();
  drawStamp(p);
}

let chipKey = '';
function updateChip(p) {
  let mounted = 0;
  let flying = -1;
  SPECIMENS.forEach((s, i) => {
    const f = clamp01((p - LAND_AT[i]) / FLIGHT);
    if (f >= 1) mounted++;
    else if (f > 0) flying = i;
  });
  let sub;
  if (flying >= 0) sub = `Mounting ${SPECIMENS[flying].name}`;
  else if (p > 0.9) sub = 'Drawer full — genus P to R, 1962';
  else sub = 'Next sheet ready on the bench';
  const key = `${mounted}:${sub}`;
  if (key === chipKey) return;
  chipKey = key;
  chipCount.textContent = `${mounted} / 6`;
  chipSub.textContent = sub;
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
