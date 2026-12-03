/**
 * Dealing around the table. Twenty cards leave the deck in rotation, each flying its own
 * quadratic Bézier arc to a seat with a lift mid-flight and a landing rotation; then every
 * hand snaps open into a five-card fan (outward from the table centre, back-out eased),
 * holds, and gathers back to the deck. Every card pose is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DEAL_START = 0.3; // seconds before the first card leaves the deck
const DEAL_GAP = 0.08; // seconds between successive cards
const FLIGHT = 0.45; // seconds a card spends in the air
const FAN_T = 0.55; // seconds for the hands to fan open
const HOLD_T = 1.2; // seconds the fans sit open
const COLLECT_T = 0.6; // seconds to gather everything back to the deck
const HANDS = [
  { fx: 0.3, fy: 0.155, label: 'NORTH WEST' },
  { fx: 0.7, fy: 0.155, label: 'NORTH EAST' },
  { fx: 0.16, fy: 0.46, label: 'WEST' },
  { fx: 0.84, fy: 0.46, label: 'EAST' },
];
const DECK = [0.5, 0.865]; // dealer position as a fraction of the stage
// ---------------------------------------------------------------------------------------------

const FAN_AT = DEAL_START + 20 * DEAL_GAP + FLIGHT + 0.15;
const COLLECT_AT = FAN_AT + FAN_T + HOLD_T;
const LOOP = COLLECT_AT + COLLECT_T + 0.35;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, cw = 40, ch = 57, deckX = 0, deckY = 0;
let statics = null, backPattern = null;
const cards = [];
const OUT = [0, 0, 0, 1, 1];
let lastText = '';

function easeOutBack(p) {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function buildCards() {
  cards.length = 0;
  const tcx = W * 0.5, tcy = H * 0.52;
  deckX = DECK[0] * W;
  deckY = DECK[1] * H;
  for (let k = 0; k < 5; k++) {
    for (let h = 0; h < 4; h++) {
      const seat = HANDS[h];
      const hx = seat.fx * W, hy = seat.fy * H;
      const th = Math.atan2(hy - tcy, hx - tcx);
      const slotX = hx + (k - 2) * 3;
      const slotY = hy + (k - 1) * 5;
      const midX = (deckX + slotX) / 2, midY = (deckY + slotY) / 2;
      const ddx = slotX - deckX, ddy = slotY - deckY;
      const dl = Math.hypot(ddx, ddy) || 1;
      const bend = (60 + h * 16) * (h % 2 ? 1 : -1);
      cards.push({
        h, k,
        order: k * 4 + h,
        dealTime: DEAL_START + (k * 4 + h) * DEAL_GAP,
        hx, hy, th,
        slotX, slotY,
        slotRot: th - Math.PI / 2 + (k - 2) * 0.05,
        ctrlX: midX + (-ddy / dl) * bend,
        ctrlY: midY + (ddx / dl) * bend,
        deckX: deckX + (k * 4 + h) * 1.4 - 9,
        deckY: deckY - (k * 4 + h) * 2,
        deckRot: ((k * 4 + h) % 3 - 1) * 0.02,
      });
    }
  }
  cards.sort((a, b) => a.dealTime - b.dealTime);
}

function makePattern() {
  const pc = document.createElement('canvas');
  pc.width = pc.height = 18;
  const g = pc.getContext('2d');
  g.fillStyle = '#efe4cf';
  g.fillRect(0, 0, 18, 18);
  g.strokeStyle = 'rgba(96,26,42,0.8)';
  g.lineWidth = 2;
  for (let x = -18; x <= 36; x += 9) {
    g.beginPath();
    g.moveTo(x, 18);
    g.lineTo(x + 18, 0);
    g.stroke();
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 18, 18);
    g.stroke();
  }
  backPattern = ctx.createPattern(pc, 'repeat');
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bg = c.createRadialGradient(W * 0.5, H * 0.45, H * 0.2, W * 0.5, H * 0.5, H);
  bg.addColorStop(0, '#2a0e15');
  bg.addColorStop(1, '#140509');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // wooden rail
  c.strokeStyle = '#54371f';
  c.lineWidth = 18;
  c.beginPath();
  c.ellipse(W * 0.5, H * 0.52, W * 0.46, H * 0.445, 0, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(240,214,170,0.18)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(W * 0.5, H * 0.52, W * 0.445, H * 0.428, 0, 0, Math.PI * 2);
  c.stroke();
  // baize
  const bz = c.createRadialGradient(W * 0.5, H * 0.48, H * 0.15, W * 0.5, H * 0.52, W * 0.42);
  bz.addColorStop(0, '#5e2531');
  bz.addColorStop(1, '#401520');
  c.fillStyle = bz;
  c.beginPath();
  c.ellipse(W * 0.5, H * 0.52, W * 0.425, H * 0.415, 0, 0, Math.PI * 2);
  c.fill();
  let seed = 29;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  c.fillStyle = 'rgba(255,235,225,0.05)';
  for (let i = 0; i < 360; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    c.fillRect(W * 0.5 + Math.cos(a) * r * W * 0.42, H * 0.52 + Math.sin(a) * r * H * 0.41, 2, 2);
  }
  // seat labels
  c.font = '600 11px "Inter Var", Inter, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = 'rgba(242,232,222,0.4)';
  for (const seat of HANDS) {
    const hx = seat.fx * W, hy = seat.fy * H;
    const th = Math.atan2(hy - H * 0.52, hx - W * 0.5);
    c.fillText(seat.label.split('').join(' '), hx + Math.cos(th) * 52, hy + Math.sin(th) * 52 + 4);
  }
  c.fillText('D E A L E R', DECK[0] * W, DECK[1] * H + 46);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cw = Math.max(30, Math.min(46, W * 0.032));
  ch = cw * 1.42;
  buildCards();
  makePattern();
  paintStatics();
}

function pose(c, t) {
  if (t < c.dealTime) {
    OUT[0] = c.deckX;
    OUT[1] = c.deckY;
    OUT[2] = c.deckRot;
    OUT[3] = 1;
    OUT[4] = 1;
    return;
  }
  const fp = (t - c.dealTime) / FLIGHT;
  if (fp < 1) {
    const e = fp * fp * (3 - 2 * fp);
    const ie = 1 - e;
    OUT[0] = c.deckX * ie * ie + c.ctrlX * 2 * e * ie + c.slotX * e * e;
    OUT[1] = c.deckY * ie * ie + c.ctrlY * 2 * e * ie + c.slotY * e * e;
    OUT[2] = c.deckRot + (c.slotRot - c.deckRot) * e;
    OUT[3] = 1 + 0.15 * Math.sin(Math.PI * e);
    OUT[4] = 1;
    return;
  }
  const q = Math.max(0, Math.min(1, (t - FAN_AT) / FAN_T));
  const eq = q === 0 ? 0 : easeOutBack(q);
  const fanAng = c.th + (c.k - 2) * 0.26 * eq;
  const fanR = 12 + eq * (44 + Math.abs(c.k - 2) * 14);
  const fanX = c.hx + Math.cos(fanAng) * fanR;
  const fanY = c.hy + Math.sin(fanAng) * fanR;
  const fanRot = fanAng - Math.PI / 2;
  OUT[0] = c.slotX + (fanX - c.slotX) * eq;
  OUT[1] = c.slotY + (fanY - c.slotY) * eq;
  OUT[2] = c.slotRot + (fanRot - c.slotRot) * eq;
  OUT[3] = 1;
  OUT[4] = 1;
}

function drawCard(x, y, rot, scale, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f4edda';
  ctx.beginPath();
  ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,100,64,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = backPattern;
  ctx.beginPath();
  ctx.roundRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(96,26,42,0.9)';
  ctx.beginPath();
  ctx.roundRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 3);
  ctx.stroke();
  ctx.restore();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  for (let i = 6; i >= 0; i--) {
    drawCard(deckX + i * 1.4 - 9, deckY - i * 2, ((i % 3) - 1) * 0.02, 1, 1);
  }
  for (const c of cards) {
    pose(c, t);
    if (t > COLLECT_AT) {
      const q = Math.min(1, (t - COLLECT_AT) / COLLECT_T);
      const e = q * q;
      OUT[0] += (deckX - OUT[0]) * e;
      OUT[1] += (deckY - OUT[1]) * e;
      OUT[2] += (0.12 - OUT[2]) * e;
      OUT[4] = 1 - q * 0.85;
    }
    drawCard(OUT[0], OUT[1], OUT[2], OUT[3], OUT[4]);
  }

  let text;
  if (t < DEAL_START) text = 'SHUFFLING';
  else if (t < FAN_AT) text = 'DEALING · CARD ' + Math.min(20, Math.floor((t - DEAL_START) / DEAL_GAP) + 1) + ' OF 20';
  else if (t < FAN_AT + FAN_T) text = 'FANNING THE HANDS';
  else if (t < COLLECT_AT) text = 'FIVE-CARD FAN · SHOW';
  else text = 'GATHERING';
  if (text !== lastText) {
    readoutEl.innerHTML = '<b>' + text + '</b>';
    lastText = text;
  }
}

layout();
render(0);
document.fonts.load('600 11px "Inter Var"').then(() => paintStatics());
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
