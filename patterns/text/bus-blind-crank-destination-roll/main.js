/**
 * Bus blind destination roll. A brass crank (a gloved hand gripping it, forearm reaching in
 * from the lower right) turns a canvas roll inside a green enamel box: destinations run
 * through the mask window with a canvas
 * jitter, and a rubber roller thuds down to seat the new name. Click the machine to crank.
 * Drawn in logical 660x420 coordinates and scaled to the wrapper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NAMES = ['VICTORIA', 'PICCADILLY CIRCUS', 'CAMDEN TOWN', 'KINGS CROSS', 'WESTMINSTER ABBEY', 'SHOREDITCH', 'GREENWICH PIER'];
const START_AT = 1;        // which name the blind opens on
const BANDS_JUMP = 3;      // names the roll passes per crank
const ROLL_T0 = 0.16;      // seconds after the click when the roll starts
const ROLL_T1 = 1.9;       // seconds when the roll locks on the new name
const ROLLER_DOWN0 = 1.82; // the rubber roller starts to descend
const ROLLER_DOWN1 = 2.08; // it seats on the window edge — the thud
const ROLLER_HOLD = 3.3;   // it lifts again
const ROLLER_UP1 = 3.6;
const JITTER = 2.6;        // peak canvas jitter, px
const CRANK_TURNS = 1.6;   // crank revolutions per jump
// ---------------------------------------------------------------------------------------------

const MW = 660;
const MH = 420;
const HOUSING = { x: 10, y: 10, w: 640, h: 400, r: 22 };
const WIN = { x: 52, y: 148, w: 404, h: 116, r: 12 };
const FP = 10; // brass frame pad around the window
const PLAQUE = { x: 52, y: 294, w: 404, h: 46 };
const HUB = { x: 546, y: 308, r: 24 };
const ARM = 64;
const ROLLER = { x: WIN.x + 14, w: WIN.w - 28, r: 15, park: 92, press: WIN.y - 13 };

const box = document.querySelector('[data-machine]');
const canvas = box.querySelector('canvas');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { idx: START_AT, angle: -0.5, rolling: null };
const fits = {};
let scale = 1;
let houseGrad, frameGrad, brassHub, brassArm, brassPlaque, shadowTop, shadowBottom;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const rr = (x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

function size() {
  const r = box.getBoundingClientRect();
  scale = Math.max(0.2, r.width / MW);
  canvas.width = Math.round(r.width * DPR);
  canvas.height = Math.round(r.height * DPR);
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
}

function gradients() {
  houseGrad = ctx.createLinearGradient(0, HOUSING.y, 0, HOUSING.y + HOUSING.h);
  houseGrad.addColorStop(0, '#2a4832');
  houseGrad.addColorStop(0.5, '#20392a');
  houseGrad.addColorStop(1, '#182a1f');
  frameGrad = ctx.createLinearGradient(0, WIN.y - FP, 0, WIN.y + WIN.h + FP);
  frameGrad.addColorStop(0, '#e2c258');
  frameGrad.addColorStop(0.45, '#b8922f');
  frameGrad.addColorStop(1, '#8a6a1e');
  brassHub = ctx.createRadialGradient(HUB.x - 8, HUB.y - 9, 3, HUB.x, HUB.y, HUB.r);
  brassHub.addColorStop(0, '#f0d878');
  brassHub.addColorStop(0.7, '#c39c33');
  brassHub.addColorStop(1, '#7c5e1c');
  brassArm = ctx.createLinearGradient(0, 0, 0, 18);
  brassArm.addColorStop(0, '#ecd488');
  brassArm.addColorStop(0.5, '#c49d34');
  brassArm.addColorStop(1, '#8a6a20');
  brassPlaque = ctx.createLinearGradient(0, PLAQUE.y, 0, PLAQUE.y + PLAQUE.h);
  brassPlaque.addColorStop(0, '#dfc05c');
  brassPlaque.addColorStop(1, '#a17d24');
  shadowTop = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + 26);
  shadowTop.addColorStop(0, 'rgba(10, 8, 4, 0.5)');
  shadowTop.addColorStop(1, 'rgba(10, 8, 4, 0)');
  shadowBottom = ctx.createLinearGradient(0, WIN.y + WIN.h - 18, 0, WIN.y + WIN.h);
  shadowBottom.addColorStop(0, 'rgba(10, 8, 4, 0)');
  shadowBottom.addColorStop(1, 'rgba(10, 8, 4, 0.38)');
}

function measureFits() {
  ctx.font = '800 46px "Mona Sans Var", "Mona Sans", sans-serif';
  for (const name of NAMES) {
    const w = ctx.measureText(name).width * 0.84;
    fits[name] = Math.min(46, 46 * (WIN.w - 64) / Math.max(1, w));
  }
}

function drawStrip(pos, jx, jy, jr) {
  const band = WIN.h;
  ctx.save();
  rr(WIN.x + 2, WIN.y + 2, WIN.w - 4, WIN.h - 4, WIN.r - 2);
  ctx.clip();
  ctx.fillStyle = '#e9debc';
  ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  const first = Math.floor(pos) - 1;
  for (let i = first; i <= first + 3; i++) {
    const top = WIN.y + (i - pos) * band;
    if (top > WIN.y + WIN.h || top + band < WIN.y) continue;
    const name = NAMES[((i % NAMES.length) + NAMES.length) % NAMES.length];
    ctx.save();
    ctx.translate(WIN.x + WIN.w / 2 + jx, top + band * 0.58 + jy);
    ctx.rotate(jr);
    ctx.scale(0.84, 1);
    ctx.font = `800 ${fits[name]}px "Mona Sans Var", "Mona Sans", sans-serif`;
    ctx.letterSpacing = '2px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#191510';
    ctx.fillText(name, 0, 0);
    ctx.restore();
    if (top > WIN.y + 4 && top < WIN.y + WIN.h - 4) {
      ctx.strokeStyle = 'rgba(90, 74, 40, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(WIN.x, top);
      ctx.lineTo(WIN.x + WIN.w, top);
      ctx.stroke();
    }
  }
  ctx.fillStyle = shadowTop;
  ctx.fillRect(WIN.x, WIN.y, WIN.w, 26);
  ctx.fillStyle = shadowBottom;
  ctx.fillRect(WIN.x, WIN.y + WIN.h - 18, WIN.w, 18);
  // glass gleam
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.beginPath();
  ctx.moveTo(WIN.x + WIN.w * 0.62, WIN.y);
  ctx.lineTo(WIN.x + WIN.w, WIN.y);
  ctx.lineTo(WIN.x + WIN.w * 0.3, WIN.y + WIN.h);
  ctx.lineTo(WIN.x + WIN.w * 0.06, WIN.y + WIN.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoller(rollerP) {
  const ry = ROLLER.park + (ROLLER.press - ROLLER.park) * rollerP;
  ctx.fillStyle = '#8a6a20';
  ctx.fillRect(ROLLER.x + 26 - 3, 22, 6, ry - 22 - ROLLER.r + 8);
  ctx.fillRect(ROLLER.x + ROLLER.w - 26 - 3, 22, 6, ry - 22 - ROLLER.r + 8);
  ctx.fillStyle = '#17130e';
  rr(ROLLER.x, ry - ROLLER.r, ROLLER.w, ROLLER.r * 2, ROLLER.r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ROLLER.x + 14, ry - ROLLER.r * 0.35);
  ctx.lineTo(ROLLER.x + ROLLER.w - 14, ry - ROLLER.r * 0.35);
  ctx.stroke();
  ctx.fillStyle = '#c49d34';
  ctx.beginPath();
  ctx.arc(ROLLER.x + 8, ry, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ROLLER.x + ROLLER.w - 8, ry, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrank(crank) {
  // the gloved forearm reaches in from beyond the lower right corner; drawn first, so the
  // fist, the crank and the machine all sit in front of it
  const gx = HUB.x + Math.cos(crank) * ARM;
  const gy = HUB.y + Math.sin(crank) * ARM;
  const fa = Math.atan2(MH + 48 - gy, MW + 42 - gx);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(fa);
  ctx.fillStyle = '#3a2313';
  rr(-8, -12, 288, 24, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 206, 156, 0.18)';
  ctx.lineWidth = 1.2;
  rr(-2, -7, 278, 14, 7);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(HUB.x, HUB.y);
  ctx.beginPath();
  ctx.arc(0, 0, HUB.r, 0, Math.PI * 2);
  ctx.fillStyle = brassHub;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6e5416';
  ctx.stroke();
  ctx.rotate(crank);
  ctx.fillStyle = brassArm;
  rr(-8, -7, ARM + 6, 14, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 66, 16, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // wooden grip at the arm tip, perpendicular to the arm
  ctx.fillStyle = '#7c4b24';
  rr(ARM - 9, -27, 18, 54, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // the gloved fist closed round the end of the grip
  ctx.fillStyle = '#3a2313';
  rr(ARM - 4, -30, 46, 60, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 206, 156, 0.2)';
  ctx.lineWidth = 1.2;
  rr(ARM, -25, 38, 50, 17);
  ctx.stroke();
  // fingers wrapped over the grip
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = '#462c17';
    rr(ARM - 17, -20 + k * 12.5, 40, 9.5, 4.75);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 206, 156, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // thumb pressed across the top of the grip
  ctx.save();
  ctx.translate(ARM + 2, -22);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#462c17';
  rr(-26, -6, 28, 12, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 206, 156, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // glove cuff at the wrist
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(fa);
  ctx.fillStyle = '#5c3a1e';
  rr(22, -15, 18, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(HUB.x, HUB.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a20';
  ctx.fill();
  ctx.strokeStyle = '#5c4413';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function render(nowSec) {
  const roll = state.rolling;
  const t = roll ? nowSec - roll.start : Infinity;
  const rp = clamp((t - ROLL_T0) / (ROLL_T1 - ROLL_T0), 0, 1);
  const eased = easeInOut(rp);
  const pos = roll ? roll.from + eased * BANDS_JUMP : state.idx;
  const crank = roll ? roll.angle0 + eased * CRANK_TURNS * Math.PI * 2 : state.angle;
  const moving = roll && rp > 0.02 && rp < 0.98;
  const amp = moving ? JITTER * (0.3 + 0.7 * Math.sin(rp * Math.PI)) : 0;
  const jx = Math.sin(nowSec * 44) * amp * 0.9;
  const jy = Math.sin(nowSec * 31 + 1.7) * amp * 0.5;
  const jr = Math.sin(nowSec * 26) * 0.004 * (amp / JITTER);
  const dip = roll && t > ROLLER_DOWN1 ? 2.6 * Math.exp(-(t - ROLLER_DOWN1) * 6) * Math.cos((t - ROLLER_DOWN1) * 24) : 0;
  const rollerP = roll
    ? t < ROLLER_DOWN0
      ? 0
      : t < ROLLER_DOWN1
        ? easeInOut((t - ROLLER_DOWN0) / (ROLLER_DOWN1 - ROLLER_DOWN0))
        : t < ROLLER_HOLD
          ? 1
          : t < ROLLER_UP1
            ? 1 - easeInOut((t - ROLLER_HOLD) / (ROLLER_UP1 - ROLLER_HOLD))
            : 0
    : 0;

  if (roll && t > ROLLER_UP1) {
    state.idx = (roll.from + BANDS_JUMP) % NAMES.length;
    state.angle = roll.angle0 + CRANK_TURNS * Math.PI * 2;
    state.rolling = null;
  }

  ctx.clearRect(0, 0, MW, MH);
  ctx.save();
  ctx.translate(0, dip);

  // housing
  rr(HOUSING.x, HOUSING.y, HOUSING.w, HOUSING.h, HOUSING.r);
  ctx.fillStyle = houseGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 14, 9, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  rr(HOUSING.x + 4, HOUSING.y + 4, HOUSING.w - 8, HOUSING.h - 8, HOUSING.r - 4);
  ctx.strokeStyle = 'rgba(235, 226, 190, 0.09)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // etched maker's title
  ctx.font = '600 15px "Inter Var", "Inter", sans-serif';
  ctx.letterSpacing = '6px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(10, 16, 11, 0.8)';
  ctx.fillText('LONDON TRANSPORT', HOUSING.x + HOUSING.w / 2 + 1.5, 62 + 1);
  ctx.fillStyle = 'rgba(226, 212, 160, 0.55)';
  ctx.fillText('LONDON TRANSPORT', HOUSING.x + HOUSING.w / 2, 62);
  ctx.letterSpacing = '0px';
  // corner screws
  for (const [sx, sy] of [[34, 34], [HOUSING.x + HOUSING.w - 34, 34], [34, HOUSING.y + HOUSING.h - 34], [HOUSING.x + HOUSING.w - 34, HOUSING.y + HOUSING.h - 34]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#a8842c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 22, 6, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // window: brass surround, cavity, canvas strip
  rr(WIN.x - FP, WIN.y - FP, WIN.w + FP * 2, WIN.h + FP * 2, 16);
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 50, 10, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(WIN.x, WIN.y, WIN.w, WIN.h, WIN.r);
  ctx.fillStyle = '#12110c';
  ctx.fill();
  drawStrip(pos, jx, jy, jr);
  rr(WIN.x, WIN.y, WIN.w, WIN.h, WIN.r);
  ctx.strokeStyle = 'rgba(60, 44, 8, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // brass route plaque
  rr(PLAQUE.x, PLAQUE.y, PLAQUE.w, PLAQUE.h, 10);
  ctx.fillStyle = brassPlaque;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 50, 10, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '800 15px "Mona Sans Var", "Mona Sans", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 244, 200, 0.75)';
  ctx.fillText('ROUTE 31 — SOUTH & EAST', PLAQUE.x + PLAQUE.w / 2, PLAQUE.y + PLAQUE.h / 2 + 1);
  ctx.fillStyle = '#4a3510';
  ctx.fillText('ROUTE 31 — SOUTH & EAST', PLAQUE.x + PLAQUE.w / 2, PLAQUE.y + PLAQUE.h / 2);
  ctx.letterSpacing = '0px';

  drawRoller(rollerP);
  drawCrank(crank);
  ctx.restore();
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

box.addEventListener('click', () => {
  if (state.rolling) return;
  state.rolling = { start: performance.now() / 1000, from: state.idx, angle0: state.angle };
});

new ResizeObserver(size).observe(box);
size();

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('800 46px "Mona Sans Var"'),
      document.fonts.load('600 15px "Inter Var"'),
    ]);
  } catch {
    /* fall back to the generic sans */
  }
  gradients();
  measureFits();
  render(performance.now() / 1000);
  requestAnimationFrame(frame);
}

boot();
