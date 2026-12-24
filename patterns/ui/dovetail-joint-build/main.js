/**
 * Dovetail joint build. A furniture maker's product page: the drawer corner is
 * drawn on canvas in three-quarter (oblique) view. One click assembles the
 * half-blind dovetail in three beats — each tail slides along its chalk guide
 * into its socket, the drawer side glides flush, a mallet tap closes the last
 * of the seam and the fit gauge sweeps to zero. Every frame is a pure function
 * of the clock since the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 166; // design px a tail slides along its guide
const GLIDE = 190; // design px the drawer side travels toward the front
const SEAM = 8; // design px of seam the mallet tap closes
const T1 = [0.08, 0.4]; // tail 1 slides home
const T2 = [0.42, 0.7]; // tail 2
const T3 = [0.85, 1.2]; // tail 3
const GLIDE_T = [1.05, 1.42]; // drawer side glides to the SEAM gap
const MALLET_LIFT = [1.15, 1.38]; // mallet leaves the bench
const MALLET_DROP = [1.38, 1.5]; // mallet descends to the joint
const SEAM_T = [1.46, 1.6]; // tap closes the seam, gauge sweeps to zero
const MALLET_SETTLE = [1.58, 1.8]; // mallet comes to rest on the joint
const SETTLED_T = 1.62; // clock at which the page reads seated
const CREAM = '#f2ead9';
const INK = '#2e2419';
const CHALK = 'rgba(248, 243, 228, 0.92)';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('[data-join]');
const price = document.querySelector('.price');
const chip = document.createElement('p');
chip.className = 'spec';
chip.setAttribute('data-chip', '');
price.insertAdjacentElement('beforebegin', chip);
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;

let phase = 'exploded'; // exploded -> joining -> done
let t0 = -1;
let lastChip = '';
let lastBtn = '';

// --- geometry in an 850x720 design space ------------------------------------------------------
const POCKETS = [
  { top: 180, bot: 264 },
  { top: 312, bot: 396 },
  { top: 444, bot: 528 },
];
const MOUTH_X = 370; // front board right edge
const BACK_X = 276; // pocket floor
const BOARD_T = 150;
const BOARD_B = 555;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const seg = (t, a, b, ease) => (t <= a ? 0 : t >= b ? 1 : ease(clamp01((t - a) / (b - a))));

function layout() {
  W = Math.max(320, canvas.clientWidth || 1);
  H = Math.max(320, canvas.clientHeight || 1);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = Math.max(0.4, Math.min(W / 850, H / 720));
  OX = Math.round((W - 850 * S) / 2);
  OY = Math.round((H - 720 * S) / 2);
}

function tailPath(x0, x1, top, bot) {
  const mouthIn = 14; // splay: the mouth is narrower than the floor
  ctx.beginPath();
  ctx.moveTo(x1, top + mouthIn);
  ctx.lineTo(x0, top);
  ctx.lineTo(x0, bot);
  ctx.lineTo(x1, bot - mouthIn);
  ctx.closePath();
}

function boardShape(x0, depth) {
  // side board: front face plus oblique top and right faces (three-quarter view)
  const x1 = x0 + 110;
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, BOARD_T);
  ctx.lineTo(x1, BOARD_T);
  ctx.lineTo(x1, BOARD_B);
  ctx.lineTo(x0, BOARD_B);
  ctx.closePath();
  ctx.fillStyle = '#8a6845';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, BOARD_T);
  ctx.lineTo(x0 + depth * 0.62, BOARD_T - depth);
  ctx.lineTo(x1 + depth * 0.62, BOARD_T - depth);
  ctx.lineTo(x1, BOARD_T);
  ctx.closePath();
  ctx.fillStyle = '#755636';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, BOARD_T);
  ctx.lineTo(x1 + depth * 0.62, BOARD_T - depth);
  ctx.lineTo(x1 + depth * 0.62, BOARD_B - depth);
  ctx.lineTo(x1, BOARD_B);
  ctx.closePath();
  ctx.fillStyle = '#6a4c2f';
  ctx.fill();
  ctx.stroke();
  // notches on the end face hinting where the tails seat
  for (const p of POCKETS) {
    ctx.fillStyle = 'rgba(46, 36, 25, 0.5)';
    ctx.fillRect(x0, p.top + 18, 7, p.bot - p.top - 36);
  }
}

function chalkText(text, x, y, size) {
  ctx.font = `600 ${size}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CHALK;
  ctx.fillText(text, x, y);
}

function drawMallet(pose) {
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.rot);
  ctx.fillStyle = '#8a6540';
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(30, -8, 80, 16, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9a7448';
  ctx.beginPath();
  ctx.roundRect(-44, -22, 88, 44, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(46, 36, 25, 0.28)';
  ctx.fillRect(-44, -9, 88, 5);
  ctx.fillRect(-44, 8, 88, 4);
  ctx.restore();
}

const malletPoses = {
  bench: { x: 730, y: 540, rot: -0.2 },
  lift: { x: 560, y: 330, rot: -0.55 },
  contact: { x: 430, y: 132, rot: -0.18 },
  rest: { x: 436, y: 127, rot: -0.15 },
};
const lerpPose = (a, b, f) => ({
  x: a.x + (b.x - a.x) * f,
  y: a.y + (b.y - a.y) * f,
  rot: a.rot + (b.rot - a.rot) * f,
});

function render(nowMs) {
  const t = t0 < 0 ? -1 : Math.max(0, (nowMs - t0) / 1000);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, W, H);
  // bench, in screen coordinates so it always reaches the canvas edges
  const benchY = OY + 560 * S;
  ctx.fillStyle = '#5c412a';
  ctx.fillRect(0, benchY, W, H - benchY);
  ctx.fillStyle = '#6d4e33';
  ctx.fillRect(0, benchY, W, Math.max(6, 12 * S));

  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(S, S);

  // bench grain
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.25)';
  ctx.lineWidth = 1.2;
  for (const gy of [592, 630, 668]) {
    ctx.beginPath();
    ctx.moveTo(-40, gy);
    ctx.bezierCurveTo(200, gy - 3, 520, gy + 3, 890, gy);
    ctx.stroke();
  }

  // the side board's remaining gap: glide ends at SEAM, the tap closes it
  let rem;
  if (t < 0) rem = GLIDE;
  else if (t < GLIDE_T[1]) rem = SEAM + (GLIDE - SEAM) * (1 - seg(t, GLIDE_T[0], GLIDE_T[1], easeInOutCubic));
  else rem = SEAM * (1 - seg(t, SEAM_T[0], SEAM_T[1], easeOutCubic));
  const boardX = MOUTH_X + 2 + rem;
  const gaugeMM = rem <= 0.01 ? 0 : 0.4 * Math.min(1, rem / SEAM);

  // fit gauge card on the bench apron
  const gaugeCard = { x: 34, y: 592, w: 172, h: 100 };
  ctx.save();
  ctx.shadowColor = 'rgba(46, 36, 25, 0.3)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.beginPath();
  ctx.roundRect(gaugeCard.x, gaugeCard.y, gaugeCard.w, gaugeCard.h, 10);
  ctx.fillStyle = '#f8f2e2';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(gaugeCard.x + 0.5, gaugeCard.y + 0.5, gaugeCard.w - 1, gaugeCard.h - 1, 10);
  ctx.stroke();

  const dial = { x: gaugeCard.x + 44, y: gaugeCard.y + 54, r: 30 };
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(dial.x, dial.y, dial.r, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI * 0.85 + (i / 4) * Math.PI * 1.3;
    ctx.beginPath();
    ctx.moveTo(dial.x + Math.cos(a) * (dial.r - 3), dial.y + Math.sin(a) * (dial.r - 3));
    ctx.lineTo(dial.x + Math.cos(a) * dial.r, dial.y + Math.sin(a) * dial.r);
    ctx.stroke();
  }
  const needleA = Math.PI * 0.85 + (gaugeMM / 0.5) * Math.PI * 1.3;
  ctx.strokeStyle = '#8a4b21';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(dial.x, dial.y);
  ctx.lineTo(dial.x + Math.cos(needleA) * (dial.r - 5), dial.y + Math.sin(needleA) * (dial.r - 5));
  ctx.stroke();
  ctx.fillStyle = '#2e2419';
  ctx.beginPath();
  ctx.arc(dial.x, dial.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8d7c60';
  ctx.fillText('FIT', dial.x, gaugeCard.y + 20);
  ctx.font = '600 13px "Inter Var", sans-serif';
  ctx.fillStyle = gaugeMM === 0 ? '#1d5c38' : '#2e2419';
  ctx.textAlign = 'left';
  ctx.fillText(`${gaugeMM.toFixed(1)} mm`, gaugeCard.x + 92, gaugeCard.y + 60);
  ctx.font = '600 8px "Inter Var", sans-serif';
  ctx.fillStyle = '#8d7c60';
  ctx.fillText('FEELER GAUGE', gaugeCard.x + 92, gaugeCard.y + 76);

  // tail positions on their guides
  const tailOffset = (i) => {
    const tt = [T1, T2, T3][i];
    return t < 0 ? TRAVEL : TRAVEL * (1 - seg(t, tt[0], tt[1], easeOutCubic));
  };

  // chalk assembly guides on the paper, exploded tail to pocket mouth
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = 'rgba(110, 90, 62, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const off = tailOffset(i);
    if (off < 20) continue; // guide leaves with the state it names
    const top = POCKETS[i].top;
    const bot = POCKETS[i].bot;
    const cy = (top + bot) / 2;
    const rx0 = BACK_X + off;
    ctx.beginPath();
    ctx.moveTo(MOUTH_X + 8, cy);
    ctx.lineTo(rx0 - 10, cy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // chalk arrowheads at each pocket mouth, until its tail arrives
  for (let i = 0; i < 3; i++) {
    if (tailOffset(i) < 20) continue;
    const cy = (POCKETS[i].top + POCKETS[i].bot) / 2;
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(MOUTH_X - 16, cy);
    ctx.lineTo(MOUTH_X - 4, cy);
    ctx.moveTo(MOUTH_X - 10, cy - 5);
    ctx.lineTo(MOUTH_X - 4, cy);
    ctx.lineTo(MOUTH_X - 10, cy + 5);
    ctx.stroke();
  }

  // drawer front board (inside face toward the viewer)
  ctx.fillStyle = '#7b5a39';
  ctx.fillRect(60, BOARD_T, 310, BOARD_B - BOARD_T);
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, BOARD_T, 310, BOARD_B - BOARD_T);
  ctx.strokeStyle = 'rgba(46, 36, 25, 0.16)';
  ctx.lineWidth = 2;
  for (const gx of [110, 170, 236, 300]) {
    ctx.beginPath();
    ctx.moveTo(gx, BOARD_T + 12);
    ctx.bezierCurveTo(gx - 7, 300, gx + 6, 420, gx - 3, BOARD_B - 10);
    ctx.stroke();
  }

  // sockets (half-blind: they stop short of the show face)
  for (let i = 0; i < 3; i++) {
    const p = POCKETS[i];
    ctx.beginPath();
    ctx.moveTo(MOUTH_X, p.top + 14);
    ctx.lineTo(BACK_X, p.top);
    ctx.lineTo(BACK_X, p.bot);
    ctx.lineTo(MOUTH_X, p.bot - 14);
    ctx.closePath();
    ctx.fillStyle = '#46311d';
    ctx.fill();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // chalk splay note beside the top socket, leader landing on its flank
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(302, 176);
  ctx.lineTo(330, 186);
  ctx.stroke();
  chalkText('1:8 SPLAY', 278, 170, 10);

  // chalk labels: pins wait in the front, tails ride on the side
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(208, 336);
  ctx.lineTo(296, 296);
  ctx.stroke();
  chalkText('PINS WAIT', 164, 344, 11);
  ctx.beginPath();
  ctx.moveTo(boardX - 6, 392);
  ctx.lineTo(boardX - 58, 404);
  ctx.stroke();
  chalkText('TAILS', boardX + 44, 386, 12);

  // tails: seated ones stay in their sockets, flying ones ride their guides
  for (let i = 0; i < 3; i++) {
    const off = tailOffset(i);
    const x0 = BACK_X + off;
    const x1 = MOUTH_X + off;
    const seated = off < 1;
    tailPath(x0, x1, POCKETS[i].top, POCKETS[i].bot);
    ctx.fillStyle = '#8a6845';
    ctx.fill();
    ctx.strokeStyle = seated ? 'rgba(46, 36, 25, 0.7)' : CHALK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(46, 36, 25, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 + 14, POCKETS[i].top + 6);
    ctx.lineTo(x1 - 14, POCKETS[i].top + 16);
    ctx.moveTo(x0 + 14, POCKETS[i].bot - 6);
    ctx.lineTo(x1 - 14, POCKETS[i].bot - 16);
    ctx.stroke();
  }

  // chalk ticks when each tail seats
  const seats = [T1[1], T2[1], T3[1]];
  for (let i = 0; i < 3; i++) {
    if (t >= seats[i]) {
      const cy = (POCKETS[i].top + POCKETS[i].bot) / 2;
      ctx.strokeStyle = CHALK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(BACK_X - 26, cy - 4);
      ctx.lineTo(BACK_X - 18, cy + 5);
      ctx.lineTo(BACK_X - 4, cy - 12);
      ctx.stroke();
    }
  }

  // drawer side, gliding flush
  boardShape(boardX, 42);

  // mallet
  let pose = malletPoses.bench;
  if (t >= 0) {
    const fLift = seg(t, MALLET_LIFT[0], MALLET_LIFT[1], easeInOutCubic);
    const fDrop = seg(t, MALLET_DROP[0], MALLET_DROP[1], easeOutCubic);
    const fSettle = seg(t, MALLET_SETTLE[0], MALLET_SETTLE[1], easeOutCubic);
    pose = lerpPose(malletPoses.bench, malletPoses.lift, fLift);
    pose = lerpPose(pose, malletPoses.contact, fDrop);
    pose = lerpPose(pose, malletPoses.rest, fSettle);
  }
  drawMallet(pose);

  ctx.restore();

  // chip + button label
  let chipText;
  const seatedCount = t < 0 ? 0 : seats.filter((e) => t >= e).length;
  if (t < 0) chipText = 'ready — 3 tails · gauge 0.4 mm';
  else if (t < GLIDE_T[0]) chipText = `joining — ${seatedCount} of 3 tails home`;
  else if (t < SETTLED_T) chipText = 'closing — side glides flush';
  else chipText = 'seated — seam 0 mm · gauge 0.0';
  if (chipText !== lastChip) {
    chip.textContent = chipText;
    lastChip = chipText;
  }
  let btnText = 'Assemble the joint';
  if (phase === 'joining') btnText = 'Joining the joint…';
  else if (phase === 'done') btnText = 'Seated — tap to run it again';
  if (btnText !== lastBtn) {
    btn.textContent = btnText;
    if (phase === 'done') btn.classList.add('done');
    lastBtn = btnText;
  }
}

btn.addEventListener('click', () => {
  if (t0 >= 0 && performance.now() - t0 < (SETTLED_T + 0.4) * 1000) return;
  phase = 'joining';
  t0 = performance.now();
});

let started = false;
function start() {
  if (started) return;
  started = true;
  layout();
  requestAnimationFrame(function frame(now) {
    render(now);
    if (t0 > 0 && phase === 'joining' && (now - t0) / 1000 >= SETTLED_T + 0.2) {
      phase = 'done';
    }
    requestAnimationFrame(frame);
  });
}

window.addEventListener('resize', () => {
  layout();
});

Promise.all([
  document.fonts.load('600 12px "Inter Var"'),
  document.fonts.load('400 16px "Lora Var"'),
])
  .then(start)
  .catch(start);
setTimeout(start, 1600);
