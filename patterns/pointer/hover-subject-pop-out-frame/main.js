/**
 * Subject pop-out frame.
 *
 * A framed travel print hangs on a sandy wall. On hover the surfer — a dark silhouette
 * riding a dawn wave — scales up about his board until he breaks the frame's top edge and
 * stands out of the print, casting a growing shadow on the wall. Inside the frame the sea
 * parallaxes downward and against the pointer while the caption plate slides aside.
 *
 * Layer order matters: the frame is a solid black slab first, the print is painted into
 * its window after it, and the surfer is drawn last, unclipped, so he crosses the border.
 *
 * The pop runs on a two-stage "charge": it reaches most of its travel as the pointer
 * settles on the frame, then eases the rest of the way, so two captures taken about one
 * and two seconds apart land on two plainly different states.
 */
import gsap from 'gsap';

// --- Tunables --------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const FRAME = { x: 160, y: 300, w: 960, h: 368, border: 18 };
const SURFER = { x: 820, baseY: 633 };
const SCALE_FULL = 1.52; // surfer scale at full pop
const POP_FAST = 0.62;   // charge reached as the pointer settles on the frame
const POP_FAST_T = 0.7;  // seconds to reach POP_FAST
const POP_TAIL_AT = 0.85; // seconds when the slow tail starts
const POP_TAIL_T = 0.65; // seconds for the tail to finish the pop
const SEA_DROP = 46;     // px the sea sinks at full pop
const SEA_LEAD = 70;     // px the sea slides against the pointer, edge to edge
const CAPTION_SLIDE = 190; // px the caption plate slides aside
const HORIZON = 430;
const C = {
  frame: '#16130e',
  fillet: '#a9853c',
  suit: '#16232e',
  spray: '#f6f3ec',
  plate: '#1d1a15',
  plateInk: '#f2e9d8',
  plateSub: '#c9bda4',
  shadow: '#382c1a',
};
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const hit = document.querySelector('[data-hit]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const INNER = {
  x: FRAME.x + FRAME.border,
  y: FRAME.y + FRAME.border,
  w: FRAME.w - FRAME.border * 2,
  h: FRAME.h - FRAME.border * 2,
};

const state = { charge: 0, px: 0.5, fonts: false };
let unit = 1;
let offX = 0;
let offY = 0;
let W = 2;
let H = 2;
let heroRect = null;
let wall = null;
let popTween = null;
let skyGrad = null;
let seaGrad = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function prerenderWall() {
  const off = document.createElement('canvas');
  off.width = Math.max(2, Math.round(W * DPR));
  off.height = Math.max(2, Math.round(H * DPR));
  const o = off.getContext('2d');
  o.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);
  const g = o.createLinearGradient(0, 0, 0, DESIGN_H);
  g.addColorStop(0, '#dccbA8'.toLowerCase());
  g.addColorStop(1, '#c6ad84');
  o.fillStyle = g;
  o.fillRect(-offX / unit, -offY / unit, W / unit, H / unit);
  // faint plaster banding
  o.fillStyle = 'rgba(120, 96, 60, 0.07)';
  o.fillRect(-offX / unit, 240, W / unit, 3);
  o.fillRect(-offX / unit, 560, W / unit, 4);
  // sand flecks in the plaster
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  o.fillStyle = 'rgba(96, 74, 44, 0.16)';
  for (let i = 0; i < 240; i++) {
    const x = (rnd() * DESIGN_W * 1.2 - offX / unit) | 0;
    const y = (rnd() * DESIGN_H * 1.2 - offY / unit) | 0;
    o.beginPath();
    o.arc(x, y, rnd() * 1.6 + 0.4, 0, Math.PI * 2);
    o.fill();
  }
  return off;
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  unit = Math.max(0.3, Math.min(W / DESIGN_W, H / DESIGN_H));
  offX = (W - DESIGN_W * unit) / 2;
  offY = (H - DESIGN_H * unit) / 2;
  heroRect = hero.getBoundingClientRect();
  wall = prerenderWall();

  skyGrad = ctx.createLinearGradient(0, INNER.y, 0, INNER.y + INNER.h);
  skyGrad.addColorStop(0, '#f6ddb4');
  skyGrad.addColorStop(0.55, '#f2cf9f');
  skyGrad.addColorStop(1, '#e8e4d2');
  seaGrad = ctx.createLinearGradient(0, HORIZON, 0, INNER.y + INNER.h + 90);
  seaGrad.addColorStop(0, '#1a9aa6');
  seaGrad.addColorStop(0.4, '#10808e');
  seaGrad.addColorStop(1, '#0a6675');

  // The hover target is the framed print itself, in device pixels.
  hit.style.left = Math.round(FRAME.x * unit + offX) + 'px';
  hit.style.top = Math.round(FRAME.y * unit + offY) + 'px';
  hit.style.width = Math.round(FRAME.w * unit) + 'px';
  hit.style.height = Math.round(FRAME.h * unit) + 'px';
}

function cloud(x, y, s) {
  ctx.fillStyle = 'rgba(250, 238, 216, 0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y + 5 * s, 16 * s, 0, Math.PI * 2);
  ctx.arc(x - 26 * s, y + 6 * s, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 6 * s, y - 10 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
}

function gull(x, y) {
  ctx.strokeStyle = 'rgba(52, 60, 66, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.quadraticCurveTo(x - 3, y - 7, x, y);
  ctx.quadraticCurveTo(x + 3, y - 7, x + 9, y);
  ctx.stroke();
}

function drawPhoto(c, pxn) {
  const seaX = clamp((0.5 - pxn) * SEA_LEAD, -35, 35);
  const seaY = SEA_DROP * c;
  ctx.save();
  ctx.beginPath();
  ctx.rect(INNER.x, INNER.y, INNER.w, INNER.h);
  ctx.clip();

  // sky and sun
  ctx.fillStyle = skyGrad;
  ctx.fillRect(INNER.x, INNER.y, INNER.w, INNER.h);
  ctx.fillStyle = 'rgba(240, 163, 92, 0.16)';
  ctx.beginPath();
  ctx.arc(350, 368, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 163, 92, 0.22)';
  ctx.beginPath();
  ctx.arc(350, 368, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0a35c';
  ctx.beginPath();
  ctx.arc(350, 368, 24, 0, Math.PI * 2);
  ctx.fill();

  cloud(240 + seaX * 0.4, 346 + seaY * 0.45, 1);
  cloud(560 + seaX * 0.4, 332 + seaY * 0.45, 0.8);
  cloud(905 + seaX * 0.4, 352 + seaY * 0.45, 0.9);
  gull(610, 362);
  gull(668, 346);

  // the sea layer parallaxes against the pop and the pointer
  ctx.save();
  ctx.translate(seaX, seaY);

  ctx.fillStyle = seaGrad;
  ctx.fillRect(INNER.x - 90, HORIZON, INNER.w + 180, INNER.y + INNER.h + 90 - HORIZON);
  ctx.strokeStyle = 'rgba(246, 243, 236, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(INNER.x - 90, HORIZON);
  ctx.lineTo(INNER.x + INNER.w + 90, HORIZON);
  ctx.stroke();

  // headland on the right horizon
  ctx.fillStyle = '#5f8886';
  ctx.beginPath();
  ctx.moveTo(1020, HORIZON);
  ctx.lineTo(1062, 394);
  ctx.lineTo(1110, 378);
  ctx.lineTo(1160, HORIZON);
  ctx.closePath();
  ctx.fill();

  // the wave the surfer rides: a swell rising to a crest and breaking
  ctx.fillStyle = '#0f8391';
  ctx.beginPath();
  ctx.moveTo(INNER.x - 90, 545);
  ctx.bezierCurveTo(360, 524, 560, 470, 690, 452);
  ctx.quadraticCurveTo(800, 442, 870, 524);
  ctx.lineTo(940, INNER.y + INNER.h + 90);
  ctx.lineTo(INNER.x - 90, INNER.y + INNER.h + 90);
  ctx.closePath();
  ctx.fill();

  // foam along the crest and whitewater where it breaks
  ctx.strokeStyle = 'rgba(246, 243, 236, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(INNER.x - 90, 545);
  ctx.bezierCurveTo(360, 524, 560, 470, 690, 452);
  ctx.quadraticCurveTo(800, 442, 870, 524);
  ctx.stroke();
  ctx.fillStyle = 'rgba(246, 243, 236, 0.9)';
  [
    [706, 470, 11], [736, 486, 14], [768, 504, 12], [744, 522, 9], [786, 528, 8], [716, 508, 7],
  ].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // foam streaks on the flat water
  ctx.strokeStyle = 'rgba(246, 243, 236, 0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const y = 566 + i * 32;
    ctx.beginPath();
    ctx.moveTo(300 + i * 40, y);
    ctx.quadraticCurveTo(520 + i * 30, y - 10, 760 - i * 30, y);
    ctx.stroke();
  }

  // a distant sail
  ctx.fillStyle = '#f4efe2';
  ctx.beginPath();
  ctx.moveTo(500, 408);
  ctx.lineTo(500, 384);
  ctx.lineTo(516, 406);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#34535a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(492, 412);
  ctx.lineTo(522, 412);
  ctx.stroke();

  ctx.restore(); // sea translate
  ctx.restore(); // inner clip
}

function drawFrame(c) {
  ctx.save();
  ctx.shadowColor = 'rgba(46, 34, 16, 0.4)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 16 + 10 * c;
  ctx.fillStyle = C.frame;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
  ctx.restore();
  ctx.strokeStyle = C.fillet;
  ctx.lineWidth = 2;
  ctx.strokeRect(INNER.x - 4, INNER.y - 4, INNER.w + 8, INNER.h + 8);
}

// The surfer silhouette, drawn about his board contact point at (0, 0), growing upward.
function silhouette(mode) {
  const shadow = mode === 'shadow';
  const col = shadow ? C.shadow : C.suit;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  if (!shadow) {
    ctx.fillStyle = C.spray;
    [
      [-96, -6, 12], [-114, -14, 9], [-128, -4, 7], [-104, -26, 7], [102, -20, 8], [118, -12, 5],
    ].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = col;
  }
  // board and fin
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-76, 8);
  ctx.lineTo(80, -10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-34, 12);
  ctx.lineTo(-48, 32);
  ctx.lineTo(-20, 14);
  ctx.closePath();
  ctx.fill();
  // legs
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-2, -126);
  ctx.lineTo(-24, -72);
  ctx.lineTo(-30, -16);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -126);
  ctx.lineTo(30, -70);
  ctx.lineTo(36, -14);
  ctx.stroke();
  // torso
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.lineTo(14, -214);
  ctx.stroke();
  // arms
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(10, -208);
  ctx.lineTo(-22, -186);
  ctx.lineTo(-56, -200);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, -210);
  ctx.lineTo(54, -228);
  ctx.lineTo(88, -244);
  ctx.stroke();
  // head and bun
  ctx.beginPath();
  ctx.arc(20, -258, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(30, -278, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawSurfer(c, mode) {
  const s = 1 + (SCALE_FULL - 1) * c;
  ctx.save();
  ctx.translate(SURFER.x, SURFER.baseY);
  ctx.scale(s, s);
  silhouette(mode);
  ctx.restore();
}

function drawPopShadow(c) {
  if (c <= 0.02) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-offX / unit, -offY / unit, W / unit, FRAME.y + 6);
  ctx.clip();
  ctx.globalAlpha = 0.16 + 0.22 * c;
  ctx.translate(SURFER.x + 12 + 26 * c, SURFER.baseY + 18 + 30 * c);
  ctx.scale(1 + (SCALE_FULL - 1) * c, 1 + (SCALE_FULL - 1) * c);
  silhouette('shadow');
  ctx.restore();
}

function drawPlate(c) {
  const t = clamp(c / 0.6, 0, 1);
  const e = 1 - (1 - t) ** 3;
  const x = INNER.x + CAPTION_SLIDE * e;
  const y = 648;
  const w = 276;
  const h = 44;
  ctx.save();
  ctx.shadowColor = 'rgba(40, 30, 14, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = C.plate;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.restore();
  if (state.fonts) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.plateInk;
    ctx.font = '600 13px "Inter Var"';
    ctx.letterSpacing = '2px';
    ctx.fillText('DAWN PATROL', x + 18, y + 18);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = C.plateSub;
    ctx.font = '400 12px "Inter Var"';
    ctx.fillText('Praia do Amado · 7:04 offshore', x + 18, y + 34);
  }
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (wall) ctx.drawImage(wall, 0, 0);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);
  const c = state.charge;
  drawFrame(c);
  drawPhoto(c, state.px);
  drawPopShadow(c);
  drawSurfer(c, 'ink');
  drawPlate(c);
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

hit.addEventListener('pointerenter', () => {
  if (popTween) popTween.kill();
  popTween = gsap
    .timeline()
    .to(state, { charge: POP_FAST, duration: POP_FAST_T, ease: 'power2.out' })
    .to(state, { charge: 1, duration: POP_TAIL_T, ease: 'power1.in' }, POP_TAIL_AT);
});
hit.addEventListener('pointerleave', () => {
  if (popTween) popTween.kill();
  popTween = gsap.to(state, { charge: 0, duration: 0.55, ease: 'power3.out' });
});
window.addEventListener('pointermove', (e) => {
  if (!heroRect) return;
  const dx = (e.clientX - heroRect.left - offX) / unit;
  state.px = clamp((dx - FRAME.x) / FRAME.w, 0, 1);
});
window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  state.fonts = true;
});

layout();
requestAnimationFrame(frame);
