/**
 * Polygraph. Three ink pens write respiration, cardio and GSR traces onto chart paper
 * that feeds leftward out of a walnut machine housing. The simulation is stateful — pen
 * phases integrate the (scripted) arousal level, GSR slews toward its target — and the
 * paper is a device-pixel buffer shifted one column per fed pixel, always with an
 * in-bounds self-copy, so the trace never smears. At load the machine "plays in" 34 s of
 * history so the sheet is full on the first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PAPER_SPEED = 62;    // logical px/s the chart paper feeds
const CYCLE = 30;          // s per calm/stress script
const STRESS_WINDOWS = [[8, 14], [24, 30]]; // s inside a cycle when the stimulus lamp is on
const RESP_CALM = 0.24;    // Hz breathing rate when calm
const RESP_STRESS = 0.5;   // Hz breathing rate under stimulus
const RESP_PX = 26;        // px amplitude of the respiration trace
const BEAT_PX = 12;        // px amplitude of the cardio spikes
const GSR_PX = 44;         // px of full-scale GSR deflection
const GSR_SLEW = 0.09;     // fraction per second the GSR moves toward its target
const WARM_S = 34;         // s of history played in before the first frame
// ---------------------------------------------------------------------------------------------

const PAPER = '#f1e9d2';
const GRID = 'rgba(120, 96, 60, 0.16)';
const INKBLUE = '#20325c';
const INKBLACK = '#262620';
const RED = '#c33d2e';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let px = 0; // paper window, logical px
let py = 0;
let pw = 0;
let ph = 0;
let paper = null;
let pctx = null;
let bw = 0; // paper buffer, device px
let bh = 0;
let colShift = 0;
let colIndex = 0;
let gridStep = 15;

// Simulated subject: phases integrate frequency, GSR slews, arousal comes from the script.
const sim = { respP: 0, beatP: 0, gsr: 0.15, stress: 0, t: 0, lastT: 0 };
const isStress = (t) => {
  const c = t % CYCLE;
  for (let i = 0; i < STRESS_WINDOWS.length; i++) {
    if (c >= STRESS_WINDOWS[i][0] && c < STRESS_WINDOWS[i][1]) return 1;
  }
  return 0;
};

// Advance the subject by dt at absolute script time t; return pen offsets in logical px.
function simStep(dt, t) {
  sim.stress = isStress(t);
  sim.respP += Math.PI * 2 * (sim.stress ? RESP_STRESS : RESP_CALM) * dt;
  sim.beatP += Math.PI * 2 * (sim.stress ? 1.25 : 0.9) * dt;
  const target = sim.stress ? 0.78 + 0.14 * Math.sin(t * 1.7) : 0.15 + 0.04 * Math.sin(t * 0.6);
  sim.gsr += (target - sim.gsr) * Math.min(1, GSR_SLEW * dt * 10);
  const cycle = sim.beatP % (Math.PI * 2);
  return {
    resp: Math.sin(sim.respP) * RESP_PX * (sim.stress ? 0.8 : 1),
    beat: (Math.exp(-((cycle / 0.35) ** 2)) - 0.35) * BEAT_PX * 1.6,
    gsr: (sim.gsr - 0.4) * GSR_PX,
  };
}

const dpx = (n) => Math.max(1, Math.round(n * DPR));

// Feed one sim tick into the paper buffer, scrolling one device column per fed pixel.
function feedHistory(v, feedPx) {
  colShift += feedPx;
  while (colShift >= 1) {
    colShift -= 1;
    colIndex++;
    pctx.drawImage(paper, -1, 0);
    // Fresh column at the right edge: paper, then a grid line every gridStep columns.
    pctx.fillStyle = PAPER;
    pctx.fillRect(bw - 1, 0, 1, bh);
    if (colIndex % gridStep === 0) {
      pctx.fillStyle = GRID;
      pctx.fillRect(bw - 1, 0, 1, bh);
    }
    // Ink dots for the three pens. Baselines are fixed fractions of the paper height.
    pctx.fillStyle = INKBLUE;
    pctx.fillRect(bw - 1, Math.round((ph * 0.28 + v.resp) * DPR), 1, dpx(2));
    pctx.fillStyle = INKBLACK;
    pctx.fillRect(bw - 1, Math.round((ph * 0.58 + v.beat) * DPR), 1, dpx(2));
    pctx.fillStyle = RED;
    pctx.fillRect(bw - 1, Math.round((ph * 0.82 + v.gsr) * DPR), 1, dpx(2));
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  px = Math.round(W * 0.36);
  py = Math.round(H * 0.36);
  pw = Math.max(10, Math.round(W - px - 168));
  ph = Math.max(10, Math.round(H * 0.5));
  bw = Math.round(pw * DPR);
  bh = Math.round(ph * DPR);
  paper = document.createElement('canvas');
  paper.width = bw;
  paper.height = bh;
  pctx = paper.getContext('2d');
  gridStep = Math.max(6, Math.round(10 * DPR));
  // Prime the sheet with grid, then play in WARM_S seconds of history.
  pctx.fillStyle = PAPER;
  pctx.fillRect(0, 0, bw, bh);
  pctx.fillStyle = GRID;
  for (let x = 0; x <= bw; x += gridStep) pctx.fillRect(x, 0, 1, bh);
  for (let y = 0; y <= bh; y += gridStep) pctx.fillRect(0, y, bw, 1);
  colShift = 0;
  colIndex = 0;
  const step = 1 / 60;
  for (let i = 0; i < WARM_S / step; i++) {
    sim.t += step;
    feedHistory(simStep(step, sim.t), PAPER_SPEED * DPR * step);
  }
}

// Pen assemblies, preallocated; v is the tip's absolute y, updated each frame.
const pens = [
  { label: 'RESPIRATION', col: INKBLUE, yFrac: 0.28, v: 0 },
  { label: 'CARDIO', col: INKBLACK, yFrac: 0.58, v: 0 },
  { label: 'GSR', col: RED, yFrac: 0.82, v: 0 },
];

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, t - (sim.lastT || t)));
  sim.lastT = t;
  const feed = PAPER_SPEED * DPR * dt;
  const n = Math.min(30, Math.max(1, Math.ceil(feed + colShift)));
  const sub = dt / n;
  for (let i = 0; i < n; i++) {
    sim.t += sub;
    feedHistory(simStep(sub, sim.t), PAPER_SPEED * DPR * sub);
  }

  // Housing: walnut with brass trims.
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(190, 158, 106, 0.35)';
  ctx.fillRect(0, 34, W, 1.5);
  ctx.fillRect(0, H - 34, W, 1.5);

  // Paper window with a brass bezel.
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.drawImage(paper, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = 'rgba(190, 158, 106, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px - 3, py - 3, pw + 6, ph + 6);

  // Three pen assemblies to the right of the paper.
  const vals = simStep(0, sim.t);
  pens[0].v = py + ph * 0.28 + vals.resp;
  pens[1].v = py + ph * 0.58 + vals.beat;
  pens[2].v = py + ph * 0.82 + vals.gsr;
  const penX = px + pw + 34;
  for (let i = 0; i < pens.length; i++) {
    const pen = pens[i];
    const restY = py + ph * pen.yFrac;
    const pivotY = restY - 46;
    const angle = Math.max(-0.6, Math.min(0.6, (pen.v - restY) / 46));
    ctx.fillStyle = '#3a2b1d';
    ctx.beginPath();
    ctx.arc(penX, pivotY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190, 158, 106, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#d8cdb4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(penX, pivotY);
    ctx.lineTo(penX + Math.sin(angle) * 46, pivotY + Math.cos(angle) * 46);
    ctx.stroke();
    const nx = penX + Math.sin(angle) * 46;
    const ny = pivotY + Math.cos(angle) * 46;
    ctx.fillStyle = pen.col;
    ctx.beginPath();
    ctx.arc(nx, ny, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(216, 205, 180, 0.85)';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(pen.label, penX - 24, restY + 66);
  }

  // Stimulus lamp and phase plate on the housing, under the paper.
  const lampOn = sim.stress === 1;
  const lampX = px + 26;
  const lampY = py + ph + 34;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 8, 0, Math.PI * 2);
  ctx.fillStyle = lampOn ? '#ff4a30' : '#4a2d24';
  ctx.fill();
  if (lampOn) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(lampX, lampY, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4a30';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = lampOn ? '#ffb49d' : 'rgba(216, 205, 180, 0.6)';
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(lampOn ? 'STIMULUS' : 'BASELINE', lampX + 18, lampY + 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(216, 205, 180, 0.6)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('3 PEN · 62 MM/S · SUBJECT 04', px + pw, lampY + 4);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
