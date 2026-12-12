/**
 * Token hoop speed grab, scrubbed by scroll. The night scene is a pure function of scroll
 * progress: the engine approaches the trackside post with the leather hoop hanging on its
 * hook, the driver's arm sweeps the hoop aboard as the cab draws level (ghost rings and
 * speed streaks sell the pace), and the run ends with the post bare, the lamp green and the
 * hoop raised in the cab. Redrawn only when scroll or size changes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560;      // scroll track height, in vh
const POST_X = 820;        // x of the trackside post
const HOOK_Y = 412;        // y of the hook the hoop hangs from
const HOOP_R = 30;         // radius of the leather hoop
const LOCO_L = 330;        // engine length, scene px
const WHEEL_R = 34;        // driving wheel radius
const REAR_START = 230;    // engine rear (cab end) at the first stop
const REAR_POST = 736;     // engine rear when the cab draws level with the post
const REAR_END = 910;      // engine rear at the last stop
const SNATCH_A = 0.5;      // scroll progress where the grab begins
const SNATCH_B = 0.58;     // scroll progress where the hoop is on the arm
const OWNED_AT = 0.72;     // hoop raised and secured
const SIGNAL_FLIP = 0.74;  // the section lamp turns green
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const signalEl = document.querySelector('[data-signal]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let u = 1;
let ox = 0;
let oy = 0;
let lastP = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * clamp01(t);
const smooth = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

let seed = 29;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const STARS = [];
for (let i = 0; i < 46; i++) STARS.push([rnd() * 1280, rnd() * 350, 0.6 + rnd(), 0.12 + rnd() * 0.5]);
const SPECKS = [];
for (let i = 0; i < 150; i++) SPECKS.push([rnd() * 1280, 552 + rnd() * 110, 0.7 + rnd() * 1.5, 0.05 + rnd() * 0.12]);
const RIDGE = [];
{
  let x = 0;
  while (x < 1300) {
    const w2 = 80 + rnd() * 120;
    RIDGE.push([x, w2, 468 + rnd() * 24]);
    x += w2;
  }
}

const sprite = (inner) => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const cc = c.getContext('2d');
  const gr = cc.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  cc.fillStyle = gr;
  cc.fillRect(0, 0, 64, 64);
  return c;
};
const SPR = {
  warm: sprite('rgba(255,190,90,0.9)'),
  red: sprite('rgba(230,70,44,0.9)'),
  green: sprite('rgba(96,210,120,0.9)'),
  smoke: sprite('rgba(196,202,214,0.5)'),
};
const blot = (spr, x, y, r, alpha) => {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
};

function roundRect(x, y, w2, h2, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w2, y, x + w2, y + h2, r);
  ctx.arcTo(x + w2, y + h2, x, y + h2, r);
  ctx.arcTo(x, y + h2, x, y, r);
  ctx.arcTo(x, y, x + w2, y, r);
  ctx.closePath();
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = H / 720;
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
}

const rearAt = (p) =>
  p < SNATCH_A ? lerp(REAR_START, REAR_POST, p / SNATCH_A) : lerp(REAR_POST, REAR_END, (p - SNATCH_A) / (1 - SNATCH_A));
const streakAt = (p) => smooth((p - 0.10) / 0.28) * (1 - 0.5 * smooth((p - 0.82) / 0.16));

function wheel(x, y, r, ang) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.2832);
  ctx.fillStyle = '#141519';
  ctx.fill();
  ctx.strokeStyle = '#3a3e46';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.32, 0, 6.2832);
  ctx.fillStyle = '#262a31';
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = 'rgba(150,156,168,0.55)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
    ctx.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(190,198,210,0.2)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r - 2, -0.6, 1.8);
  ctx.stroke();
}

function drawHoop(x, y, rot, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(0, 0, HOOP_R, 0, 6.2832);
  ctx.strokeStyle = '#33200f';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = '#96602a';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, HOOP_R - 2, -2.5, -1.1);
  ctx.strokeStyle = '#c98f4c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawSignal(p) {
  const x = 118;
  ctx.strokeStyle = '#221d16';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, 642);
  ctx.lineTo(x, 376);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, 392);
  ctx.lineTo(x + 40, 392);
  ctx.stroke();
  const drop = smooth((p - (SIGNAL_FLIP - 0.08)) / 0.14);
  ctx.save();
  ctx.translate(x + 40, 392);
  ctx.rotate(drop * 1.1);
  ctx.fillStyle = '#7e2c21';
  ctx.fillRect(-34, -8, 38, 15);
  ctx.fillStyle = 'rgba(238,232,220,0.7)';
  ctx.fillRect(-30, -3, 30, 3);
  ctx.restore();
  const green = smooth((p - SIGNAL_FLIP) / 0.08);
  ctx.globalCompositeOperation = 'lighter';
  if (green < 1) blot(SPR.red, x + 44, 402, 20, 0.75 * (1 - green));
  if (green > 0) blot(SPR.green, x + 44, 402, 20, 0.85 * green);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = green > 0.5 ? '#3f7a4c' : '#6e2a20';
  ctx.beginPath();
  ctx.arc(x + 44, 402, 6, 0, 6.2832);
  ctx.fill();
}

function drawPost(p) {
  const x = POST_X;
  ctx.fillStyle = '#3a3126';
  ctx.fillRect(x - 5, 384, 10, 178);
  ctx.fillStyle = '#4c4132';
  ctx.fillRect(x + 1, 384, 4, 178);
  ctx.fillStyle = '#d9d3c5';
  ctx.fillRect(x - 6, 468, 12, 10);
  ctx.fillRect(x - 6, 498, 12, 10);
  ctx.strokeStyle = '#221d16';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 16, HOOK_Y);
  ctx.lineTo(x + 1, HOOK_Y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14, HOOK_Y - 4);
  ctx.lineTo(x - 14, HOOK_Y + 9);
  ctx.stroke();
  if (p < SNATCH_A) drawHoop(x - 14, HOOK_Y + 37, 0.05, 1);
}

function drawDriverArm(p, rear) {
  if (p < SNATCH_A) return;
  const shoulder = [rear + 58, 444];
  let hand;
  let elbow;
  if (p < SNATCH_B) {
    hand = [818, 448];
    elbow = [rear + 78, 470];
  } else {
    const q = smooth((p - SNATCH_B) / (OWNED_AT - SNATCH_B));
    hand = [lerp(818, rear + 40, q), lerp(448, 413, q)];
    elbow = [rear + 32, 462 - 10 * q];
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1a2028';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1]);
  ctx.lineTo(elbow[0], elbow[1]);
  ctx.lineTo(hand[0], hand[1]);
  ctx.stroke();
  ctx.strokeStyle = '#4d5a6c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1]);
  ctx.lineTo(elbow[0], elbow[1]);
  ctx.lineTo(hand[0], hand[1]);
  ctx.stroke();
  ctx.fillStyle = '#c08a5a';
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], 4.8, 0, 6.2832);
  ctx.fill();
  if (p < SNATCH_B) {
    drawHoop(814, 452, -0.12, 1);
    ctx.globalCompositeOperation = 'lighter';
    blot(SPR.warm, 818, 450, 44, 0.2);
    ctx.strokeStyle = 'rgba(255,190,110,0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(828, 418);
    ctx.quadraticCurveTo(842, 448, 822, 464);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    drawHoop(842, 474, -0.34, 0.22);
  } else {
    drawHoop(hand[0] - 3, hand[1] - 2, -0.28, 1);
  }
}

function drawSmoke(p, rear) {
  const cx = rear + 296;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const f = (i + 0.5) / 5;
    blot(SPR.smoke, cx - 20 * f - 8, 392 - 24 * f - 5 * Math.sin(p * 40 + i * 2), 8 + 14 * f, 0.26 - 0.042 * i);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawTrain(p, rear) {
  const front = rear + LOCO_L;
  const st = streakAt(p);
  if (st > 0.02) {
    ctx.strokeStyle = `rgba(210,217,230,${0.15 * st})`;
    ctx.lineCap = 'round';
    [[446, 150, 2.4], [474, 210, 2], [504, 120, 2.6]].forEach(([y, len, w2]) => {
      ctx.lineWidth = w2;
      ctx.beginPath();
      ctx.moveTo(rear - 14, y);
      ctx.lineTo(rear - 14 - len, y);
      ctx.stroke();
    });
  }
  const dist = rear - REAR_START;
  const th = dist / WHEEL_R;
  const drivers = [64, 148, 232].map((o) => [rear + o, 554]);
  drivers.forEach(([x, y]) => wheel(x, y, WHEEL_R, th));
  wheel(rear + 296, 571, 18, dist / 18);
  const pins = drivers.map(([x, y]) => [x + Math.cos(th) * 13, y + Math.sin(th) * 13]);
  ctx.strokeStyle = '#8d939e';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pins[0][0], pins[0][1]);
  ctx.lineTo(pins[1][0], pins[1][1]);
  ctx.lineTo(pins[2][0], pins[2][1]);
  ctx.stroke();
  ctx.fillStyle = '#c3c8d2';
  pins.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, 6.2832);
    ctx.fill();
  });
  ctx.fillStyle = '#1e2126';
  ctx.fillRect(rear + 4, 516, LOCO_L - 8, 26);
  ctx.fillStyle = '#39434f';
  roundRect(rear + 112, 430, LOCO_L - 122, 88, 10);
  ctx.fill();
  ctx.fillStyle = '#2b333c';
  roundRect(front - 42, 426, 46, 94, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(16,20,26,0.55)';
  [172, 228, 284].forEach((o) => ctx.fillRect(rear + o, 430, 7, 88));
  ctx.fillStyle = '#46525f';
  ctx.beginPath();
  ctx.arc(rear + 212, 431, 15, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#20262e';
  ctx.fillRect(rear + 288, 400, 16, 32);
  ctx.fillRect(rear + 284, 398, 24, 6);
  ctx.strokeStyle = 'rgba(190,198,210,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rear + 120, 448);
  ctx.lineTo(front - 12, 448);
  ctx.stroke();
  ctx.fillStyle = '#6e2d22';
  ctx.fillRect(front - 6, 486, 10, 34);
  ctx.fillStyle = '#9aa0aa';
  ctx.beginPath();
  ctx.arc(front + 6, 502, 7, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#191f27';
  ctx.fillRect(front - 18, 402, 18, 17);
  ctx.globalCompositeOperation = 'lighter';
  blot(SPR.warm, front + 2, 410, 24, 0.85);
  ctx.fillStyle = 'rgba(255,205,130,0.10)';
  ctx.beginPath();
  ctx.moveTo(front - 3, 404);
  ctx.lineTo(front - 3, 432);
  ctx.lineTo(front + 252, 502);
  ctx.lineTo(front + 252, 396);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#414c5c';
  roundRect(rear + 4, 398, 116, 122, 8);
  ctx.fill();
  ctx.fillStyle = '#2e3742';
  ctx.fillRect(rear + 2, 388, 122, 13);
  ctx.fillStyle = '#141a23';
  roundRect(rear + 26, 412, 66, 56, 5);
  ctx.fill();
  ctx.fillStyle = '#0b0e13';
  ctx.beginPath();
  ctx.arc(rear + 56, 440, 11, 0, 6.2832);
  ctx.fill();
  ctx.fillRect(rear + 40, 450, 34, 20);
  ctx.strokeStyle = 'rgba(255,205,140,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rear + 56, 440, 11, -2.7, -0.7);
  ctx.stroke();
  drawDriverArm(p, rear);
  drawSmoke(p, rear);
}

function scene(p) {
  const rear = rearAt(p);
  const sky = ctx.createLinearGradient(0, 0, 0, 506);
  sky.addColorStop(0, '#0f1420');
  sky.addColorStop(0.55, '#212a3b');
  sky.addColorStop(0.84, '#43413c');
  sky.addColorStop(1, '#6d563d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 506);
  ctx.fillStyle = '#e3e9f4';
  for (const [x, y, r, a] of STARS) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(16,20,30,0.45)';
  ctx.beginPath();
  ctx.ellipse(200, 128, 180, 15, 0, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(780, 88, 230, 13, 0, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1120, 176, 190, 12, 0, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#0d1118';
  ctx.beginPath();
  ctx.moveTo(0, 506);
  for (const [x, w2, h2] of RIDGE) {
    ctx.lineTo(x + w2 * 0.5, h2);
    ctx.lineTo(x + w2, 490);
  }
  ctx.lineTo(1280, 506);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#161b14';
  ctx.fillRect(0, 504, 1280, 46);
  ctx.fillStyle = '#28241e';
  ctx.fillRect(0, 548, 1280, 118);
  ctx.fillStyle = '#1b1712';
  ctx.fillRect(0, 664, 1280, 56);
  ctx.fillStyle = '#c9bfae';
  for (const [x, y, r, a] of SPECKS) {
    ctx.globalAlpha = a;
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#131009';
  for (let x = 6; x < 1300; x += 46) ctx.fillRect(x, 593, 26, 12);
  ctx.fillStyle = '#4a4335';
  ctx.fillRect(0, 562, 1280, 3);
  ctx.fillStyle = '#877f70';
  ctx.fillRect(0, 588, 1280, 5);
  ctx.fillStyle = '#c2b9a8';
  ctx.fillRect(0, 588, 1280, 1.6);
  drawSignal(p);
  drawPost(p);
  drawTrain(p, rear);
}

function draw(p) {
  phaseEl.textContent =
    p < 0.44 ? 'APPROACH · TOKEN ON POST' : p < 0.62 ? 'EXCHANGE · HOOP TO ARM' : 'OWNED · TOKEN ABOARD';
  const green = p >= SIGNAL_FLIP;
  signalEl.textContent = green ? 'GREEN' : 'RED';
  signalEl.style.color = green ? '#8fd6a2' : '#e2604a';
  ctx.fillStyle = '#10141f';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  scene(p);
  ctx.restore();
}

const st = ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    lastP = self.progress;
    draw(lastP);
  },
});
layout();
draw(st.progress);
window.addEventListener('resize', () => {
  layout();
  draw(lastP);
});
