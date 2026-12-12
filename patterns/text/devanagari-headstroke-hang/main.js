/**
 * Devanagari typesets itself. The shirorekha headline bar draws across first; the aksharas
 * drop from behind it and hook beneath it one by one; the vowel sign clips on above the bar
 * and the finished word hangs complete, with a slow sheen travelling along the headline.
 * Every frame is a pure function of a seconds clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTS = ['न', 'म', 'स्त'];   // aksharas of नमस्ते, left to right
const BAR_END = 1.5;               // seconds the headline bar takes to draw
const DROPS = [1.9, 2.6, 3.3];     // second each akshara starts its descent
const DROP_S = 0.35;               // seconds a descent takes
const MATRA_AT = 3.95;             // seconds the vowel sign clips on above the bar
const MATRA_S = 0.4;               // seconds the vowel sign takes to seat
const CAPTION_AT = 4.85;           // seconds the latin caption appears
const LOOP = 9.0;                  // seconds before the page resets
const INK = '#26211a';
const ACCENT = '#a33d20';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const caption = document.querySelector('[data-caption]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DEV = '"Devanagari Sangam MN", "Noto Sans Devanagari", "Nirmala UI", serif';

const probe = document.createElement('canvas').getContext('2d');
const paper = document.createElement('canvas');
let W = 1;
let H = 1;
let fs = 320;
let ascent = 1;
let descent = 1;
let totalW = 1;
let wordX0 = 0;
let baseline = 1;
let BAR_H = 24;
let clusterX = [];
const widths = [];

function measure() {
  probe.font = `700 ${fs}px ${DEV}`;
  const m = probe.measureText(PARTS.join(''));
  widths.length = 0;
  PARTS.forEach((p) => widths.push(probe.measureText(p).width));
  ascent = m.actualBoundingBoxAscent;
  descent = m.actualBoundingBoxDescent;
  const track = fs * 0.055;
  totalW = widths.reduce((a, b) => a + b, 0) + track * (PARTS.length - 1);
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fs = 320;
  measure();
  // keep the whole flight, the bar, the vowel sign and the descenders inside the frame
  while (fs > 120 && (2 * ascent + 26 + descent > H * 0.7 || totalW > W - 220)) {
    fs -= 12;
    measure();
  }
  BAR_H = Math.max(14, fs * 0.075);
  baseline = Math.min(H * 0.645, H * 0.81 - descent);
  baseline = Math.max(baseline, 66 + 2 * ascent);
  wordX0 = (W - totalW) / 2;
  clusterX = [];
  let x = wordX0;
  const track = fs * 0.055;
  widths.forEach((w) => {
    clusterX.push(x);
    x += w + track;
  });
}

function bakePaper() {
  paper.width = Math.round(W * DPR);
  paper.height = Math.round(H * DPR);
  const g = paper.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rg = g.createRadialGradient(W / 2, H * 0.42, H * 0.1, W / 2, H * 0.42, Math.max(W, H) * 0.72);
  rg.addColorStop(0, '#fbf7ef');
  rg.addColorStop(0.55, '#f2ebdd');
  rg.addColorStop(1, '#dbcfb4');
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
}

const easeInOut = (u) => u * u * (3 - 2 * u);
const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const easeOutBack = (u) => {
  const c = 0.9;
  return 1 + (c + 1) * ((u - 1) ** 3) + c * ((u - 1) ** 2);
};

let lastStage = '';
let captionOn = false;

function render(now) {
  const t = now % LOOP;
  ctx.drawImage(paper, 0, 0, W, H);

  // baseline guide
  ctx.strokeStyle = 'rgba(38, 33, 26, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(wordX0 - 44, baseline + 0.5);
  ctx.lineTo(wordX0 + totalW + 44, baseline + 0.5);
  ctx.stroke();

  ctx.font = `700 ${fs}px ${DEV}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const seatTop = baseline - ascent;

  // aksharas: a faint ghost at the seat first, then the descent from behind the bar
  PARTS.forEach((p, i) => {
    const st = DROPS[i];
    if (t < st) {
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = INK;
      ctx.fillText(p, clusterX[i], baseline);
      return;
    }
    const u = Math.min(1, (t - st) / DROP_S);
    const e = easeOutBack(u);
    const off = -(ascent - 2) * (1 - e);
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.fillText(p, clusterX[i], baseline + off);
  });

  // shirorekha headline bar
  const bp = t >= BAR_END ? 1 : easeInOut(t / BAR_END);
  const bw = (totalW + 22) * bp;
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(wordX0 - 11, seatTop - BAR_H + 2, Math.max(2, bw), BAR_H, 3);
  ctx.fill();
  if (bp < 1) {
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(wordX0 - 11 + bw, seatTop - BAR_H / 2 + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // slow sheen travelling along the finished bar
  if (t >= BAR_END) {
    const u = ((t - BAR_END) / 2.6) % 1;
    const sx = wordX0 - 11 + u * (totalW + 22);
    const sg = ctx.createLinearGradient(sx - 32, 0, sx + 32, 0);
    sg.addColorStop(0, 'rgba(255, 252, 244, 0)');
    sg.addColorStop(0.5, 'rgba(255, 252, 244, 0.20)');
    sg.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 32, seatTop - BAR_H + 2, 64, BAR_H);
  }

  // vowel sign clipped onto the bar, over the last akshara
  if (t >= MATRA_AT) {
    const u = Math.min(1, (t - MATRA_AT) / MATRA_S);
    const off = -16 * (1 - easeOutCubic(u));
    const last = PARTS.length - 1;
    const mx = clusterX[last] + widths[last] * 0.6;
    const my = seatTop - BAR_H + off;
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = Math.max(7, fs * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - 22, my + 9);
    ctx.bezierCurveTo(mx - 20, my - 9, mx + 2, my - 17, mx + 26, my - 3);
    ctx.stroke();
  }

  const seated = PARTS.filter((_, i) => t > DROPS[i] + DROP_S + 0.05).length;
  let stage;
  if (t < BAR_END) stage = 'Drawing shirorekha';
  else if (t < MATRA_AT) stage = `Hanging akshara ${seated} / ${PARTS.length}`;
  else stage = 'Namaste · set';
  if (stage !== lastStage) {
    readout.textContent = stage;
    lastStage = stage;
  }
  const cap = t >= CAPTION_AT;
  if (cap !== captionOn) {
    caption.classList.toggle('show', cap);
    captionOn = cap;
  }
  ctx.globalAlpha = 1;
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  render((nowMs - t0) / 1000);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  bakePaper();
  render(0);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(start);
window.addEventListener('resize', () => {
  layout();
  bakePaper();
});
