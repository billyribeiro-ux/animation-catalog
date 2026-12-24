/**
 * Tensile test on a drag. The crosshead, the specimen, the chart and every readout are pure
 * functions of one drag progress value, so the page settles the instant the drag pauses and
 * the captured frames always agree with the readouts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 320; // px of rightward drag for the full test stroke
const SNAP_AT = 0.86; // drag progress where the specimen snaps
const STRAIN_SHAPE = 0.64; // exponent on drag progress; under 1 front-loads the elastic rise
const GAUGE_MM = 60; // real gauge length the drawn specimen stands for
const BREAK_STRAIN = 34; // elongation at break, percent
const STRESS_MAX = 500; // chart y scale, MPa
const STRAIN_MAX = 40; // chart x scale, percent
const CURVE = [[0, 0], [2.2, 300], [5.5, 312], [13, 402], [22, 448], [28, 434], [31, 412], [34, 372]];
// -----------------------------------------------------------------------------------------------

const lab = document.querySelector('[data-lab]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const outs = {
  stress: document.querySelector('[data-stress]'),
  strain: document.querySelector('[data-strain]'),
  ext: document.querySelector('[data-ext]'),
  state: document.querySelector('[data-state]'),
};
const hint = document.querySelector('[data-hint]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Machine geometry in a 1280x720 design space.
const CX = 730; // specimen centreline
const COL = { w: 34 };
const GRIP = { w: 124, h: 54, fixedY: 118, restY: 374 };
const HEAD = { w: 76, h: 52, top: 146 };
const GAUGE = { w: 46, top: 198, restLen: 150 };
const TRAVEL = Math.round(GAUGE.restLen * (BREAK_STRAIN / 100)); // 51 px = 20.4 mm
const CHART = { x0: 470, y0: 544, x1: 1246, y1: 706, padL: 56, padT: 22, padR: 20, padB: 34 };
const PLOT = {
  x0: CHART.x0 + CHART.padL,
  y0: CHART.y0 + CHART.padT,
  x1: CHART.x1 - CHART.padR,
  y1: CHART.y1 - CHART.padB,
};
const JAG = [0, 4, 1, 6, 2, 5, 1, 4, 0];
const CORAL = '#e8452f';
const CORAL_DARK = '#b8402e';
const STEEL = '#3f454e';
const STEEL_EDGE = '#262b31';

let u = 0;
let dragging = false;
let startX = 0;
let fractured = false;
let vw = 1;
let vh = 1;
let unit = 1;
let ox = 0;
let oy = 0;

const pull = () => (u <= 0 ? 0 : Math.pow(Math.min(u, SNAP_AT) / SNAP_AT, STRAIN_SHAPE));
const gaugeBottom = () => GAUGE.top + GAUGE.restLen + TRAVEL * pull();

function stressAt(s) {
  for (let i = 1; i < CURVE.length; i++) {
    const xa = CURVE[i - 1][0];
    const ya = CURVE[i - 1][1];
    const xb = CURVE[i][0];
    const yb = CURVE[i][1];
    if (s <= xb) return ya + (yb - ya) * ((s - xa) / (xb - xa));
  }
  return CURVE[CURVE.length - 1][1];
}

function resize() {
  vw = Math.max(1, lab.clientWidth);
  vh = Math.max(1, lab.clientHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  unit = Math.min(vw / 1280, vh / 720);
  ox = (vw - 1280 * unit) / 2;
  oy = (vh - 720 * unit) / 2;
}

function gaugeHalf(y, strain) {
  const thin = 3 * clamp01((strain - 2.2) / 30);
  const neck = 15 * clamp01((strain - 20) / 8);
  const mid = (GAUGE.top + gaugeBottom()) / 2;
  return Math.max(12, GAUGE.w - thin - neck * Math.exp(-Math.pow((y - mid) / 30, 2))) / 2;
}

function steelRect(x, y, w, h) {
  ctx.fillStyle = STEEL;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), 4);
  ctx.fill();
  ctx.strokeStyle = STEEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 3, y + 2, Math.max(0, w - 6), 3);
}

function drawMachine() {
  ctx.strokeStyle = 'rgba(90, 100, 112, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 470; x <= 1280; x += 26) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
  }
  for (let y = 10; y <= 720; y += 26) {
    ctx.moveTo(470, y);
    ctx.lineTo(1280, y);
  }
  ctx.stroke();

  steelRect(560, 84, COL.w, 524 - 84);
  steelRect(900 - COL.w, 84, COL.w, 524 - 84);
  steelRect(560, 84, 340, 32);
  steelRect(560, 492, 340, 32);

  ctx.strokeStyle = '#6b727c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let y = 130; y < 490; y += 20) {
    ctx.moveTo(560 + COL.w - 9, y);
    ctx.lineTo(560 + COL.w - 3, y);
    ctx.moveTo(900 - COL.w + 3, y);
    ctx.lineTo(900 - COL.w + 9, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#9aa0a8';
  ctx.font = '600 11px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.fillText('VALLI UTM-100 · 100 kN', CX - 30, 104);
  ctx.fillStyle = fractured ? '#d5453a' : u > 0.01 ? '#e0a63a' : '#39b26a';
  ctx.beginPath();
  ctx.arc(876, 100, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrip(y, jawAtBottom) {
  const x = CX - GRIP.w / 2;
  ctx.fillStyle = '#59616c';
  ctx.beginPath();
  ctx.roundRect(x, y, GRIP.w, GRIP.h, 5);
  ctx.fill();
  ctx.strokeStyle = STEEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, GRIP.w, GRIP.h, 5);
  ctx.clip();
  ctx.strokeStyle = 'rgba(30,34,40,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let hx = x - GRIP.h; hx < x + GRIP.w; hx += 13) {
    ctx.moveTo(hx, y + GRIP.h + 2);
    ctx.lineTo(hx + GRIP.h + 4, y - 2);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#2e333a';
  ctx.fillRect(x + 8, jawAtBottom ? y + GRIP.h - 6 : y, GRIP.w - 16, 6);
}

function gaugePoly(yA, yB, jagA, jagB, strain) {
  const halfA = gaugeHalf(yA, strain);
  const halfB = gaugeHalf(yB, strain);
  ctx.beginPath();
  ctx.moveTo(CX - halfA, yA);
  for (let y = yA + 6; y < yB; y += 6) ctx.lineTo(CX - gaugeHalf(y, strain), y);
  if (jagB) {
    for (let i = 0; i < JAG.length; i++) {
      ctx.lineTo(CX - halfB + (i / (JAG.length - 1)) * halfB * 2, yB - 3 + JAG[i]);
    }
  } else {
    ctx.lineTo(CX + halfB, yB);
  }
  for (let y = yB - 6; y > yA; y -= 6) ctx.lineTo(CX + gaugeHalf(y, strain), y);
  if (jagA) {
    for (let i = JAG.length - 1; i >= 0; i--) {
      ctx.lineTo(CX + halfA - (i / (JAG.length - 1)) * halfA * 2, yA + 4 - JAG[i]);
    }
  } else {
    ctx.lineTo(CX + halfA, yA);
  }
  ctx.closePath();
}

function paintSpecimen() {
  ctx.fillStyle = '#ff644e';
  ctx.fill();
  ctx.strokeStyle = CORAL_DARK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawHead(yTop) {
  ctx.fillStyle = '#ff644e';
  ctx.beginPath();
  ctx.roundRect(CX - HEAD.w / 2, yTop, HEAD.w, HEAD.h, 7);
  ctx.fill();
  ctx.strokeStyle = CORAL_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSpecimen(strain) {
  const gB = gaugeBottom();
  if (!fractured) {
    drawHead(HEAD.top);
    drawHead(gB);
    gaugePoly(GAUGE.top, gB, false, false, strain);
    paintSpecimen();
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CX - 6, GAUGE.top + 10);
    ctx.lineTo(CX - 6, gB - 10);
    ctx.stroke();
  } else {
    const breakY = (GAUGE.top + gB) / 2 + 6;
    drawHead(HEAD.top);
    gaugePoly(GAUGE.top, breakY, false, true, strain);
    paintSpecimen();
    drawHead(gB);
    gaugePoly(breakY + 9, gB, true, false, strain);
    paintSpecimen();
  }
}

const px = (s) => PLOT.x0 + (s / STRAIN_MAX) * (PLOT.x1 - PLOT.x0);
const py = (v) => PLOT.y1 - (v / STRESS_MAX) * (PLOT.y1 - PLOT.y0);

function drawChart(strain, stress) {
  ctx.fillStyle = '#f7f8fa';
  ctx.strokeStyle = '#d3d6db';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(CHART.x0, CHART.y0, CHART.x1 - CHART.x0, CHART.y1 - CHART.y0, 10);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(120,126,134,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let s = 5; s <= 40; s += 5) {
    ctx.moveTo(px(s), PLOT.y0);
    ctx.lineTo(px(s), PLOT.y1);
  }
  for (let v = 100; v <= 500; v += 100) {
    ctx.moveTo(PLOT.x0, py(v));
    ctx.lineTo(PLOT.x1, py(v));
  }
  ctx.stroke();

  ctx.strokeStyle = '#9aa0a8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PLOT.x0, PLOT.y0);
  ctx.lineTo(PLOT.x0, PLOT.y1);
  ctx.lineTo(PLOT.x1, PLOT.y1);
  ctx.stroke();

  ctx.fillStyle = '#6a6f78';
  ctx.font = '500 11px "Inter Var"';
  ctx.textAlign = 'center';
  for (let s = 0; s <= 40; s += 10) ctx.fillText(String(s), px(s), PLOT.y1 + 18);
  ctx.textAlign = 'right';
  for (let v = 0; v <= 500; v += 100) ctx.fillText(String(v), PLOT.x0 - 8, py(v) + 4);

  const sMax = fractured ? BREAK_STRAIN : strain;
  ctx.strokeStyle = CORAL;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(px(0), py(0));
  for (let s = 0.4; s <= sMax; s += 0.4) ctx.lineTo(px(s), py(stressAt(s)));
  ctx.lineTo(px(sMax), py(stressAt(sMax)));
  ctx.stroke();

  if (fractured) {
    ctx.strokeStyle = 'rgba(232,69,47,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(BREAK_STRAIN), py(stressAt(BREAK_STRAIN)));
    ctx.lineTo(px(BREAK_STRAIN), py(0));
    ctx.stroke();
    ctx.strokeStyle = '#c23a2e';
    ctx.lineWidth = 2.5;
    const bx = px(BREAK_STRAIN);
    const by = py(stressAt(BREAK_STRAIN));
    ctx.beginPath();
    ctx.moveTo(bx - 7, by - 7);
    ctx.lineTo(bx + 7, by + 7);
    ctx.moveTo(bx - 7, by + 7);
    ctx.lineTo(bx + 7, by - 7);
    ctx.stroke();

    // fracture stamp, top-right of the frame on clear plaster
    ctx.fillStyle = 'rgba(255,241,238,0.92)';
    ctx.strokeStyle = CORAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(946, 96, 262, 44, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c23a2e';
    ctx.textAlign = 'center';
    ctx.font = '700 17px "Inter Var"';
    ctx.fillText('FRACTURED', 1077, 116);
    ctx.font = '600 11px "Inter Var"';
    ctx.fillText(
      `ELONG. AT BREAK ${BREAK_STRAIN.toFixed(1)}% · ${((GAUGE_MM * BREAK_STRAIN) / 100).toFixed(1)} MM`,
      1077,
      132
    );
  }

  if (strain > 0.3) {
    const dx = px(strain);
    const dy = py(stress);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(120,126,134,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PLOT.x0, dy);
    ctx.lineTo(dx, dy);
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx, PLOT.y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(dx, dy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function stateWord(strain) {
  if (fractured) return 'FRACTURED';
  if (strain < 0.05) return 'CLAMPED';
  if (strain < 2.2) return 'ELASTIC';
  if (strain < 6) return 'YIELD';
  if (strain < 20) return 'PLASTIC';
  return 'NECKING';
}

function setReadouts(strain, stress) {
  const values = [
    [outs.stress, stress.toFixed(1)],
    [outs.strain, strain.toFixed(1)],
    [outs.ext, ((strain / 100) * GAUGE_MM).toFixed(1)],
    [outs.state, stateWord(strain)],
  ];
  for (const [el, v] of values) {
    if (el.textContent !== v) el.textContent = v;
  }
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#e9eaee';
  ctx.fillRect(0, 0, vw, vh);
  ctx.translate(ox, oy);
  ctx.scale(unit, unit);
  const strain = BREAK_STRAIN * pull();
  const stress = fractured ? 0 : stressAt(strain);
  drawMachine();
  drawSpecimen(strain);
  drawGrip(GRIP.fixedY, true);
  drawGrip(GRIP.restY + TRAVEL * pull(), false);
  drawChart(strain, stress);
  setReadouts(strain, stress);
}

lab.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  lab.setPointerCapture(e.pointerId);
  e.preventDefault();
});
lab.addEventListener('pointermove', (e) => {
  if (!dragging || fractured) return;
  u = clamp01((e.clientX - startX) / DRAG_RANGE);
  if (u >= SNAP_AT) {
    fractured = true;
    u = SNAP_AT;
  }
  hint.classList.add('gone');
});
const release = () => {
  dragging = false;
};
lab.addEventListener('pointerup', release);
lab.addEventListener('pointercancel', release);
window.addEventListener('resize', resize);

resize();
if (document.fonts && document.fonts.load) document.fonts.load('700 13px "Inter Var"').catch(() => {});

function frame() {
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
