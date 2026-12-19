/**
 * Identikit compositing desk. Six transparent feature films slide one at a time into
 * register over a blank base plate, in catalogue order, while a parts list ticks them off;
 * a red exhibit stamp thumps down on the assembled witness. A new suspect is composited
 * each loop. Every frame is a pure function of the clock, which starts when fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.1; // seconds per composite
const FLIGHT = 0.55; // seconds one film takes to slide into register
const STARTS = [0.3, 1.0, 1.7, 2.4, 3.1, 3.8]; // catalogue order: hair, brows, eyes, nose, mouth, jaw
const STAMP_T = [4.5, 4.85]; // exhibit stamp thump window
const RESET_T = [6.55, 6.95]; // composite lifts off before the loop wraps
const SETS = [
  { h: 1, b: 0, e: 0, n: 2, m: 0, j: 0, no: '4471' },
  { h: 0, b: 2, e: 1, n: 0, m: 2, j: 1, no: '2318' },
  { h: 2, b: 1, e: 2, n: 1, m: 1, j: 2, no: '5062' },
];
const CODES = {
  h: ['H-07', 'H-12', 'H-21'],
  b: ['B-14', 'B-27', 'B-33'],
  e: ['E-203', 'E-188', 'E-241'],
  n: ['N-88', 'N-64', 'N-95'],
  m: ['M-45', 'M-52', 'M-38'],
  j: ['J-114', 'J-97', 'J-131'],
};
const NAMES = ['HAIR', 'BROWS', 'EYES', 'NOSE', 'MOUTH', 'JAW'];
const KEYS = ['h', 'b', 'e', 'n', 'm', 'j'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const WIDE = '"Mona Sans Var", sans-serif';
const SANS = '"Inter Var", sans-serif';
const CHARCOAL = '#332e26';

let W = 2;
let H = 2;
let U = 1;
let OX = 0;
let OY = 0;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.28, Math.min(W / 1280, H / 720));
  OX = (W - 1280 * U) / 2;
  OY = (H - 720 * U) / 2;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outBack = (t) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function roundedRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), Math.max(0, rr));
}

const codeOf = (i, set) => CODES[KEYS[i]][set[KEYS[i]]];

// ---- feature drawings, in face-plate local coordinates ---------------------------------------
function drawHair(v) {
  ctx.fillStyle = '#353027';
  ctx.beginPath();
  if (v === 0) {
    ctx.moveTo(-150, -46);
    ctx.bezierCurveTo(-150, -150, -80, -208, 0, -208);
    ctx.bezierCurveTo(80, -208, 150, -150, 150, -46);
    ctx.bezierCurveTo(120, -78, 70, -104, 10, -100);
    ctx.bezierCurveTo(-50, -96, -110, -80, -150, -46);
  } else if (v === 1) {
    ctx.moveTo(-142, -70);
    ctx.bezierCurveTo(-142, -160, -70, -202, 0, -202);
    ctx.bezierCurveTo(70, -202, 142, -160, 142, -70);
    ctx.bezierCurveTo(100, -92, 40, -100, -10, -96);
    ctx.bezierCurveTo(-60, -92, -110, -86, -142, -70);
  } else {
    ctx.ellipse(0, -28, 158, 176, 0, Math.PI, Math.PI * 2);
    ctx.bezierCurveTo(140, -84, 90, -96, 40, -88);
    ctx.bezierCurveTo(-10, -80, -80, -92, -132, -70);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBrows(v) {
  ctx.strokeStyle = CHARCOAL;
  ctx.lineCap = 'round';
  for (const m of [1, -1]) {
    ctx.save();
    ctx.scale(m, 1);
    ctx.lineWidth = v === 1 ? 8 : v === 2 ? 4.5 : 6.5;
    ctx.beginPath();
    if (v === 0) {
      ctx.moveTo(30, -50);
      ctx.quadraticCurveTo(62, -66, 94, -54);
    } else if (v === 1) {
      ctx.moveTo(28, -56);
      ctx.lineTo(94, -56);
    } else {
      ctx.moveTo(30, -50);
      ctx.quadraticCurveTo(64, -76, 96, -52);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawEyes(v) {
  const w = 56;
  const h = v === 1 ? 15 : v === 2 ? 26 : 21;
  const iris = v === 2 ? 14 : v === 1 ? 10 : 12;
  for (const m of [1, -1]) {
    ctx.save();
    ctx.scale(m, 1);
    const cx = 62;
    const cy = -14;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.quadraticCurveTo(cx, cy - h, cx + w / 2, cy);
    ctx.quadraticCurveTo(cx, cy + h, cx - w / 2, cy);
    ctx.fillStyle = '#f1ead9';
    ctx.fill();
    ctx.strokeStyle = CHARCOAL;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, iris, 0, Math.PI * 2);
    ctx.fillStyle = v === 2 ? '#3d4a3e' : '#4a4335';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, iris * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#171411';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - iris * 0.3, cy - iris * 0.35, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 2, cy - 3);
    ctx.quadraticCurveTo(cx, cy - h - 3, cx + w / 2 - 2, cy - 3);
    ctx.strokeStyle = CHARCOAL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawNose(v) {
  ctx.strokeStyle = CHARCOAL;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const m of [1, -1]) {
    ctx.save();
    ctx.scale(m, 1);
    ctx.beginPath();
    if (v === 2) {
      ctx.moveTo(12, -6);
      ctx.quadraticCurveTo(16, 26, 9, 46);
    } else {
      ctx.moveTo(10, -6);
      ctx.quadraticCurveTo(13, 24, 8, 44);
    }
    ctx.stroke();
    ctx.restore();
  }
  const nw = v === 1 ? 30 : 22;
  ctx.beginPath();
  ctx.moveTo(-nw, 50);
  ctx.quadraticCurveTo(-nw + 8, 60, -4, 57);
  ctx.moveTo(nw, 50);
  ctx.quadraticCurveTo(nw - 8, 60, 4, 57);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-12, 44);
  ctx.quadraticCurveTo(0, 52 + (v === 2 ? 8 : 0), 12, 44);
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawMouth(v) {
  const y = 104;
  ctx.strokeStyle = CHARCOAL;
  ctx.fillStyle = '#a5776f';
  ctx.lineWidth = 2.5;
  if (v === 1) {
    ctx.beginPath();
    ctx.moveTo(-46, y);
    ctx.quadraticCurveTo(0, y + 8, 46, y - 2);
    ctx.stroke();
  } else {
    const up = v === 2 ? -6 : 0;
    ctx.beginPath();
    ctx.moveTo(-52, y + up);
    ctx.quadraticCurveTo(0, y - 12 + up, 52, y - 2 + up);
    ctx.quadraticCurveTo(0, y + 26 + up, -52, y + up);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-52, y + up);
    ctx.quadraticCurveTo(0, y - 12 + up, 52, y - 2 + up);
    ctx.stroke();
  }
}

function drawJaw(v) {
  const chin = v === 0 ? 200 : v === 1 ? 196 : 210;
  const a1 = 1.45;
  const a2 = Math.PI - 1.45;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-147, 28);
    if (v === 0) {
      ctx.quadraticCurveTo(-150, 118, -56, chin - 10);
      ctx.quadraticCurveTo(0, chin + 10, 56, chin - 10);
      ctx.quadraticCurveTo(150, 118, 147, 28);
    } else if (v === 1) {
      ctx.quadraticCurveTo(-146, 122, -30, chin - 6);
      ctx.quadraticCurveTo(0, chin + 6, 30, chin - 6);
      ctx.quadraticCurveTo(146, 122, 147, 28);
    } else {
      ctx.quadraticCurveTo(-148, 116, -22, chin - 26);
      ctx.lineTo(0, chin);
      ctx.lineTo(20, chin - 22);
      ctx.quadraticCurveTo(148, 116, 147, 28);
    }
  };
  outline();
  ctx.fillStyle = '#ddd2ba';
  ctx.ellipse(0, 6, 148, 182, 0, a1, a2, false);
  ctx.fill();
  outline();
  ctx.strokeStyle = CHARCOAL;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(51, 46, 38, 0.25)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const yy = 150 + k * 11;
    ctx.beginPath();
    ctx.moveTo(-70 + k * 6, yy);
    ctx.quadraticCurveTo(0, yy + 14, 70 - k * 6, yy);
    ctx.stroke();
  }
}

function drawFeature(i, v) {
  if (i === 0) drawHair(v);
  else if (i === 1) drawBrows(v);
  else if (i === 2) drawEyes(v);
  else if (i === 3) drawNose(v);
  else if (i === 4) drawMouth(v);
  else drawJaw(v);
}

// ----------------------------------------------------------------------------------------------
const FC = { x: 408, y: 456 };

function drawPlate() {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  roundedRectPath(-168, -212, 336, 424, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 145, 168, 0.5)';
  ctx.lineWidth = 1.2;
  roundedRectPath(-168, -212, 336, 424, 8);
  ctx.stroke();
  ctx.fillStyle = '#ddd2ba';
  ctx.beginPath();
  ctx.ellipse(0, 6, 148, 182, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  roundedRectPath(-166, -210, 332, 420, 7);
  ctx.clip();
  ctx.fillStyle = '#d5c9b0';
  ctx.fillRect(-62, 160, 124, 60);
  ctx.fillStyle = 'rgba(120, 100, 70, 0.16)';
  ctx.beginPath();
  ctx.ellipse(52, 6, 96, 170, 0, -0.62, 0.62);
  ctx.fill();
  ctx.fillStyle = '#a09577';
  ctx.font = `500 10px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('BASE PLATE · BLANK', 0, 200);
  ctx.restore();
}

function drawSheet(i, xoff, tilt, tint, set) {
  ctx.save();
  ctx.translate(xoff, 0);
  ctx.rotate(tilt);
  ctx.fillStyle = `rgba(178, 205, 222, ${tint})`;
  roundedRectPath(-168, -212, 336, 424, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 145, 168, 0.55)';
  ctx.lineWidth = 1.2;
  roundedRectPath(-168, -212, 336, 424, 8);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 255, ${tint * 0.9})`;
  ctx.lineWidth = 10;
  for (const sx of [-120, -60, 0, 60, 120]) {
    ctx.beginPath();
    ctx.moveTo(sx, -212);
    ctx.lineTo(sx - 40, 212);
    ctx.stroke();
  }
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(-168, -60, 46, 84);
  ctx.strokeStyle = 'rgba(110, 145, 168, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-167.5, -59.5, 45, 83);
  ctx.save();
  ctx.translate(-145, -18);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#1e3a5c';
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(codeOf(i, set), 0, 4);
  ctx.restore();
  ctx.save();
  roundedRectPath(-166, -210, 332, 420, 7);
  ctx.clip();
  drawFeature(i, set[KEYS[i]]);
  ctx.restore();
  ctx.restore();
}

function drawStamp(set, p) {
  if (p <= 0.01) return;
  const s = 1 + 0.7 * (1 - outBack(p));
  ctx.save();
  ctx.translate(556, 638);
  ctx.rotate(-0.16);
  ctx.scale(Math.max(0.2, s), Math.max(0.2, s));
  ctx.globalAlpha *= Math.min(1, p * 2.4) * 0.92;
  ctx.strokeStyle = '#b4362e';
  ctx.lineWidth = 3.5;
  roundedRectPath(-172, -40, 344, 80, 10);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  roundedRectPath(-163, -31, 326, 62, 7);
  ctx.stroke();
  ctx.fillStyle = '#b4362e';
  ctx.font = `700 27px ${WIDE}`;
  ctx.textAlign = 'center';
  ctx.fillText(`COMPOSITE NO. ${set.no}`, 0, -4);
  ctx.font = `500 12px ${MONO}`;
  ctx.fillText('EXHIBIT A · SQUADRON 9', 0, 22);
  ctx.restore();
}

function drawPanel(set, loopT) {
  const px = 800;
  const pw = 416;
  ctx.fillStyle = 'rgba(74, 62, 40, 0.14)';
  roundedRectPath(px + 10, 236, pw, 428, 4);
  ctx.fill();
  ctx.fillStyle = '#f7f2e6';
  roundedRectPath(px, 226, pw, 428, 4);
  ctx.fill();
  ctx.strokeStyle = '#ddd2bb';
  ctx.lineWidth = 1;
  roundedRectPath(px + 0.5, 226.5, pw - 1, 427, 4);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6b5b3a';
  ctx.font = `600 13px ${MONO}`;
  ctx.fillText('PARTS LIST', px + 18, 256);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b4362e';
  ctx.fillText(`NO. ${set.no}`, px + pw - 18, 256);
  ctx.strokeStyle = 'rgba(107, 91, 58, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 18, 270);
  ctx.lineTo(px + pw - 18, 270);
  ctx.stroke();
  const reset = loopT >= RESET_T[0];
  for (let i = 0; i < 6; i++) {
    const y = 300 + i * 52;
    const seatAt = STARTS[i] + FLIGHT;
    const flying = !reset && loopT >= STARTS[i] && loopT < seatAt;
    const seated = !reset && loopT >= seatAt;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a09577';
    ctx.font = `500 12px ${MONO}`;
    ctx.fillText(String(i + 1).padStart(2, '0'), px + 18, y + 22);
    ctx.save();
    ctx.translate(px + 62, y + 14);
    ctx.scale(0.105, 0.105);
    drawFeature(i, set[KEYS[i]]);
    ctx.restore();
    ctx.fillStyle = '#2e2820';
    ctx.font = `500 15px ${SANS}`;
    ctx.fillText(NAMES[i], px + 92, y + 22);
    ctx.fillStyle = '#6b5b3a';
    ctx.font = `500 12px ${MONO}`;
    ctx.fillText(codeOf(i, set), px + 168, y + 22);
    ctx.textAlign = 'right';
    if (seated) {
      ctx.fillStyle = '#2f7d4f';
      ctx.fillText('IN REGISTER ✓', px + pw - 18, y + 22);
    } else if (flying) {
      ctx.fillStyle = '#b4862c';
      ctx.fillText('SLIDING', px + pw - 18, y + 22);
    } else {
      ctx.fillStyle = '#b0a488';
      ctx.fillText('· AWAITING', px + pw - 18, y + 22);
    }
    ctx.strokeStyle = 'rgba(107, 91, 58, 0.14)';
    ctx.beginPath();
    ctx.moveTo(px + 18, y + 40);
    ctx.lineTo(px + pw - 18, y + 40);
    ctx.stroke();
  }
  const count = reset ? 0 : STARTS.filter((s) => loopT >= s + FLIGHT).length;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6b5b3a';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillText('REGISTER', px + 18, 632);
  ctx.fillStyle = 'rgba(107, 91, 58, 0.18)';
  ctx.fillRect(px + 96, 622, 220, 8);
  ctx.fillStyle = '#2f7d4f';
  ctx.fillRect(px + 96, 622, 220 * (count / 6), 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#2e2820';
  ctx.fillText(`${count}/6`, px + pw - 18, 632);
}

function render(t) {
  const loopT = t % LOOP;
  const set = SETS[Math.floor(t / LOOP) % SETS.length];

  ctx.fillStyle = '#e7dfcf';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);

  // witness board on the desk
  ctx.fillStyle = 'rgba(74, 62, 40, 0.16)';
  roundedRectPath(88, 242, 668, 458, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(74, 62, 40, 0.10)';
  roundedRectPath(80, 234, 668, 458, 4);
  ctx.fill();
  ctx.fillStyle = '#f7f2e6';
  roundedRectPath(74, 226, 668, 458, 4);
  ctx.fill();
  ctx.strokeStyle = '#ddd2bb';
  ctx.lineWidth = 1;
  roundedRectPath(74.5, 226.5, 667, 457, 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214, 196, 156, 0.8)';
  ctx.save();
  ctx.translate(96, 222);
  ctx.rotate(-0.14);
  ctx.fillRect(-44, -12, 88, 26);
  ctx.restore();
  ctx.save();
  ctx.translate(720, 224);
  ctx.rotate(0.12);
  ctx.fillRect(-44, -12, 88, 26);
  ctx.restore();

  const compA = 1 - seg(loopT, RESET_T[0], RESET_T[1]);
  const plateA = Math.max(1 - seg(loopT, 6.55, 6.85), seg(loopT, 6.95, 7.08));

  ctx.save();
  ctx.translate(FC.x, FC.y);
  ctx.globalAlpha = plateA;
  drawPlate();
  ctx.globalAlpha = compA;
  for (let i = 0; i < 6; i++) {
    if (loopT >= STARTS[i] + FLIGHT) {
      const seatAge = loopT - (STARTS[i] + FLIGHT);
      const tint = Math.max(0.05, 0.3 * (1 - seatAge / 0.25));
      drawSheet(i, 0, 0, tint, set);
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = seg(loopT, STARTS[i], STARTS[i] + FLIGHT);
    if (p > 0 && p < 1) {
      const q = inOutCubic(p);
      drawSheet(i, (1 - q) * -520, (1 - q) * -0.085, 0.3, set);
    }
  }
  ctx.restore();

  // the stamp lands in board coordinates, not in the face-plate transform
  ctx.globalAlpha = compA;
  drawStamp(set, seg(loopT, STAMP_T[0], STAMP_T[1]) * (1 - seg(loopT, 6.55, 6.75)));
  ctx.globalAlpha = 1;

  drawPanel(set, loopT);
  ctx.restore();
}

layout();
window.addEventListener('resize', layout);

let t0 = null;
function frame(now) {
  render(t0 === null ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.race([
  Promise.all([
    document.fonts.load('700 20px "Mona Sans Var"'),
    document.fonts.load('500 16px "Inter Var"'),
    document.fonts.load('400 16px "Inter Var"'),
  ]).then(() => document.fonts.ready),
  new Promise((resolve) => setTimeout(resolve, 1600)),
]).then(() => {
  t0 = performance.now();
});
