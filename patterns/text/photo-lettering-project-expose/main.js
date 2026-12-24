/**
 * Photo-lettering bench as a pure function of the page clock: the letter disk spins each
 * glyph of WORD to the port, an amber flash projects it through lens and mirrors onto the
 * paper web, the web ratchets one pitch per letter while the word develops dark, and after
 * the last letter a blade cuts the finished proof from the roll into the delivery tray.
 * Every position on screen is derived from the same clock, so looping and the gate's captures
 * land on planned states.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PHOTOSET';
const CYCLE = 600; // ms per letter: spin, flash, develop, ratchet
const PITCH = 40; // px the paper advances per letter
const LOOP = 9000;
const DEVELOP = 1100; // ms an exposed letter takes to develop dark
// ---------------------------------------------------------------------------------------------

const T0 = 900; // the first cycle starts here; before that the bench stands ready
const N = WORD.length;
const EXPOSE_X = 585; // fixed point the lens projects onto
const WEB_Y = 574; // top of the paper web
const WEB_H = 56;
const WEB_LEFT0 = 480; // the web's free left end before the first ratchet
const ROLL_X = 1008;
const CUT_X = 660; // where the blade falls, one margin right of the word
const CUT_AT = T0 + (N - 1) * CYCLE + 600; // word complete → blade (5700)

const canvas = document.querySelector('[data-bench]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = 1280 * DPR;
canvas.height = 720 * DPR;
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const prog = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const lerp = (a, b, p) => a + (b - a) * p;
const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const idx = (ch) => ch.charCodeAt(0) - 65;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (c1, c2, p) => {
  const a = hex(c1);
  const b = hex(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], p))}, ${Math.round(lerp(a[1], b[1], p))}, ${Math.round(lerp(a[2], b[2], p))})`;
};

// --- timeline ---------------------------------------------------------------------------------
const cycleAt = (k) => T0 + k * CYCLE;
const exposeT = (k) => cycleAt(k) + 180;
const stepFrac = (t, j) => prog(t, cycleAt(j) + 460, cycleAt(j) + 600);
const sFloat = (t) => {
  let s = 0;
  for (let j = 0; j < N - 1; j++) s += stepFrac(t, j);
  return s;
};
const exposedCount = (t) => (t < exposeT(0) ? 0 : clamp(Math.floor((t - exposeT(0)) / CYCLE) + 1, 0, N));

function beamAlpha(t) {
  if (t < T0 || t >= CUT_AT) return 0;
  const s = cycleAt(Math.floor((t - T0) / CYCLE));
  if (t < s + 180) return 0;
  if (t < s + 420) return 1;
  return Math.max(0, 1 - (t - s - 420) / 580);
}

function curFloat(t) {
  if (t >= CUT_AT) return lerp(idx(WORD[N - 1]), idx(WORD[0]), easeIO(prog(t, 8400, 8700)));
  const k = clamp(Math.floor((t - T0) / CYCLE), 0, N - 1);
  const spin = easeIO(prog(t, cycleAt(k), cycleAt(k) + 180));
  const from = k === 0 ? idx(WORD[0]) : idx(WORD[k - 1]);
  return lerp(from, idx(WORD[k]), spin);
}

const pieceFall = (t) => easeOut(prog(t, CUT_AT + 100, CUT_AT + 360));
const pieceOut = (t) => easeIO(prog(t, 7400, 7850));
const refeed = (t) => easeIO(prog(t, 7850, 8400));
const cutDone = (t) => t >= CUT_AT + 100;

function letterColor(dev) {
  if (dev < 0.07) return '#fff8ec';
  return mix('#e2bd8d', '#17130e', clamp((dev - 0.07) / 0.93, 0, 1));
}

// --- drawing ----------------------------------------------------------------------------------
function drawBody() {
  ctx.fillStyle = '#17181b';
  ctx.beginPath();
  ctx.roundRect(150, 224, 980, 448, 14);
  ctx.fill();
  ctx.fillStyle = '#1c1e22';
  ctx.beginPath();
  ctx.roundRect(166, 240, 948, 416, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(775, 240);
  ctx.lineTo(775, 656);
  ctx.stroke();
  ctx.fillStyle = '#0d0e10';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc([178, 1102][i % 2], [246, 646][Math.floor(i / 2)], 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0d0e10';
  for (let i = 0; i < 4; i++) ctx.fillRect(620, 300 + i * 12, 120, 3);
  ctx.fillStyle = '#565b64';
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  try {
    ctx.letterSpacing = '2px';
  } catch (e) {}
  ctx.fillText('PHOTO-LETTERING BENCH · JOB 041', 820, 470);
  try {
    ctx.letterSpacing = '0px';
  } catch (e) {}
}

function drawLamp(t, alpha) {
  ctx.fillStyle = '#101114';
  ctx.beginPath();
  ctx.roundRect(196, 345, 66, 52, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.strokeRect(196, 345, 66, 52);
  ctx.fillStyle = `rgba(255, 180, 94, ${0.25 + 0.75 * alpha})`;
  ctx.fillRect(256, 357, 6, 28);
}

const PITCH_ANGLE = (Math.PI * 2) / 26;

function drawDisk(t, alpha) {
  const cx = 400;
  const cy = 371;
  ctx.fillStyle = '#262a31';
  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2228';
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#30343b';
  ctx.lineWidth = 2;
  const cur = curFloat(t);
  for (let i = 0; i < 26; i++) {
    const a = (i - cur) * PITCH_ANGLE;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * 112, cy + Math.cos(a) * 112);
    ctx.lineTo(cx + Math.sin(a) * 118, cy + Math.cos(a) * 118);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.font = '500 15px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8f959f';
  for (let i = 0; i < 26; i++) {
    const a = (i - cur) * PITCH_ANGLE;
    if (Math.abs(a) < PITCH_ANGLE / 2) continue;
    ctx.fillText(String.fromCharCode(65 + i), cx + Math.sin(a) * 100, cy + Math.cos(a) * 100);
  }
  // Port window at the bottom of the disk, holding the selected glyph.
  ctx.fillStyle = '#0e0f12';
  ctx.beginPath();
  ctx.roundRect(382, 466, 36, 28, 5);
  ctx.fill();
  if (alpha > 0) {
    ctx.fillStyle = `rgba(255, 180, 94, ${0.4 * alpha})`;
    ctx.beginPath();
    ctx.roundRect(376, 460, 48, 40, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#ffb45e';
  ctx.font = '700 20px "Mona Sans Var", sans-serif';
  ctx.fillText(String.fromCharCode(65 + Math.round(cur) % 26), cx, 481);
  ctx.strokeStyle = `rgba(255, 138, 61, ${0.4 + 0.6 * alpha})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 130, Math.PI / 2 - 0.12, Math.PI / 2 + 0.12);
  ctx.stroke();
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
}

function drawOptics() {
  ctx.strokeStyle = '#0d0e10';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(400, 524);
  ctx.lineTo(585, 524);
  ctx.moveTo(585, 524);
  ctx.lineTo(585, 574);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.arc(400, 512, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 138, 61, 0.6)';
  ctx.beginPath();
  ctx.arc(400, 512, 10, 0, Math.PI * 2);
  ctx.stroke();
  for (const [mx, my] of [[400, 524], [585, 524]]) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#2e3239';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
}

function drawBeam(alpha) {
  if (alpha <= 0) return;
  const segs = [
    [400, 503, 400, 524],
    [400, 524, 585, 524],
    [585, 524, 585, 574],
  ];
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(255, 138, 61, ${0.3 * alpha})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segs) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 217, 160, ${alpha})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segs) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  ctx.fillStyle = `rgba(255, 180, 94, ${0.55 * alpha})`;
  ctx.beginPath();
  ctx.arc(400, 503, 14 * alpha, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 180, 94, ${0.35 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(EXPOSE_X, WEB_Y + 2, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 230, 190, ${0.8 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(EXPOSE_X, WEB_Y + 2, 12, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeb(left, dy, cutEdge) {
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(left, WEB_Y + dy, ROLL_X - left, WEB_H);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.fillRect(left, WEB_Y + dy, ROLL_X - left, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fillRect(left, WEB_Y + dy + WEB_H - 2, ROLL_X - left, 2);
  if (cutEdge) {
    ctx.fillStyle = '#c9c2b2';
    ctx.fillRect(left, WEB_Y + dy, 2, WEB_H);
  }
}

function drawLetters(t, dy, pieceMode) {
  ctx.font = '700 38px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let k = 0; k < N; k++) {
    if (t < exposeT(k)) break;
    const shift = pieceMode ? N - 1 - k : clamp(sFloat(t) - k, 0, N - 1 - k);
    const cx = EXPOSE_X - PITCH * shift;
    ctx.fillStyle = letterColor(prog(t, exposeT(k), exposeT(k) + DEVELOP));
    ctx.fillText(WORD[k], cx, WEB_Y + 42 + dy);
  }
}

function drawRoll(t, left) {
  ctx.fillStyle = '#26292f';
  ctx.beginPath();
  ctx.arc(ROLL_X, 602, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.arc(ROLL_X, 602, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
  for (let r = 38; r <= 46; r += 4) {
    ctx.beginPath();
    ctx.arc(ROLL_X, 602, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const angle = ((WEB_LEFT0 - left) / PITCH) * 0.18;
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ROLL_X, 602);
  ctx.lineTo(ROLL_X + Math.sin(angle) * 34, 602 - Math.cos(angle) * 34);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.arc(ROLL_X, 602, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlade(t) {
  ctx.fillStyle = '#0e0f12';
  ctx.fillRect(650, 516, 20, 92);
  const cutP = prog(t, CUT_AT, CUT_AT + 100);
  const upP = prog(t, CUT_AT + 360, CUT_AT + 500);
  const y = 516 + 44 * cutP * (1 - upP);
  ctx.fillStyle = '#3a3e46';
  ctx.fillRect(656, y, 8, 60);
  ctx.fillStyle = '#ff8a3d';
  ctx.fillRect(656, y + 58, 8, 2);
}

function drawTrayBack() {
  ctx.fillStyle = '#0f1013';
  ctx.fillRect(175, 648, 510, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(175, 648, 510, 2);
}

function drawTrayLip() {
  ctx.fillStyle = '#1a1c20';
  ctx.fillRect(175, 666, 510, 8);
}

function drawReadout(t, now) {
  ctx.fillStyle = '#101114';
  ctx.beginPath();
  ctx.roundRect(800, 254, 290, 84, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 180, 94, 0.25)';
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 15px "Inter Var", sans-serif';
  ctx.fillStyle = '#ffb45e';
  ctx.fillText('JOB — PHOTOSET', 816, 284);
  const k = clamp(Math.floor((t - T0) / CYCLE), 0, N - 1);
  let status;
  if (t < T0) status = 'STANDBY · DISK AT P';
  else if (t < CUT_AT) {
    const phase = t < cycleAt(k) + 180 ? 'TURNING TO' : 'EXPOSING';
    status = `${phase} ${WORD[k]} · ${exposedCount(t)} OF 8 SET`;
  }
  else if (t < CUT_AT + 360) status = 'CUTTING PROOF';
  else status = 'COMPLETE · PROOF CUT';
  ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(status, 816, 312);
  const done = t >= CUT_AT + 360 ? N : exposedCount(t);
  for (let i = 0; i < N; i++) {
    if (i < done) {
      ctx.fillStyle = '#ff8a3d';
      ctx.fillRect(816 + i * 22, 322, 14, 10);
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.strokeRect(816.5 + i * 22, 322.5, 13, 9);
    }
  }
  const run = t >= T0 && t < CUT_AT + 360;
  ctx.fillStyle = run ? `rgba(255, 138, 61, ${0.5 + 0.5 * Math.sin(now / 150)})` : t >= CUT_AT + 360 ? '#ff8a3d' : 'rgba(255, 138, 61, 0.25)';
  ctx.beginPath();
  ctx.arc(770, 268, 5, 0, Math.PI * 2);
  ctx.fill();
}

let t0 = -1;

function render(now) {
  if (t0 < 0) t0 = now;
  const t = Math.max(0, now - t0);
  ctx.clearRect(0, 0, 1280, 720);
  const alpha = beamAlpha(t);

  drawBody();
  drawLamp(t, alpha);
  drawDisk(t, alpha);
  drawOptics();

  if (!cutDone(t)) {
    const left = WEB_LEFT0 - PITCH * sFloat(t);
    drawWeb(left, 0, false);
    drawBeam(alpha);
    drawLetters(t, 0);
    drawRoll(t, left);
    drawBlade(t);
    drawReadout(t, now);
  } else {
    const left = lerp(CUT_X + 4, WEB_LEFT0, refeed(t));
    drawWeb(left, 0, true);
    drawRoll(t, left);
    drawBlade(t);
    drawTrayBack();
    if (t < 7850) {
      const fall = pieceFall(t);
      const dx = 560 * pieceOut(t);
      ctx.save();
      ctx.beginPath();
      ctx.rect(175, 566, 510, 106);
      ctx.clip();
      ctx.translate(dx, 42 * fall);
      drawWeb(200, 0, true);
      ctx.fillRect(658, WEB_Y, 2, WEB_H);
      drawLetters(exposeT(N - 1) + DEVELOP, 0, true);
      ctx.restore();
    }
    drawTrayLip();
    drawReadout(t, now);
  }

  requestAnimationFrame(render);
}

document.fonts.ready.then(() => requestAnimationFrame(render));

// The page is composed at 1280×720 and scales to fit any viewport.
const fit = () => document.documentElement.style.setProperty('--s', String(Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
window.addEventListener('resize', fit);
fit();
