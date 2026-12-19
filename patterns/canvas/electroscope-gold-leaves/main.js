/**
 * Gold-leaf electroscope. A charged ebonite rod strides in from the top right toward the
 * cap; induced charge drives the two gold leaves apart in a springy fan that holds. A
 * fingertip then grounds the cap, a spark snaps, and the leaves collapse at once. The leaf
 * angle is a damped spring driven by the same charge value shown on the readout, so the
 * chip and the drawing always agree. The scene is laid out in design coordinates centred on
 * a 1280x720 frame and scaled uniformly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.6; // seconds per cycle
const ROD_IN_AT = 0.25; // rod starts in from the top right
const ROD_IN_DUR = 1.95; // seconds of the approach
const ROD_OUT_AT = 5.8; // rod starts withdrawing as the finger arrives
const ROD_OUT_DUR = 1.1; // seconds of the withdrawal
const GROUND_AT = 5.88; // fingertip lands on the cap
const HAND_AT = 5.55; // hand starts in from the right
const HAND_LEAVE = 7.25; // hand lifts away
const MAX_HALF = 55; // widest leaf angle from vertical, degrees, each side
const SPRING_K = 170; // leaf hinge stiffness
const SPRING_DAMP = 9.4; // leaf hinge damping
const LEAF_LEN = 184; // leaf length in design px
const Q_MAX = 3.3; // induced charge at the cap, nC
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SANS = '"Inter Var", Inter, sans-serif';
const DESIGN_W = 1280;
const DESIGN_H = 720;
const BALL = { x: 900, y: 168, r: 26 };
const PIVOT = { x: 900, y: 404 };
const CASE = { l: 716, r: 1084, t: 344, b: 612 };
const TOUCH = { x: 882, y: 150 }; // where the fingertip meets the ball
const ROD_HOLD = { x: 952, y: 132 };
const ROD_AXIS = { x: 205, y: -160 };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const easeInCubic = (u) => u ** 3;
const lerp = (a, b, u) => a + (b - a) * u;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chargeEl = document.querySelector('[data-charge]');
const spreadEl = document.querySelector('[data-spread]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let U = 1;
let bgLayer = null;
let vignette = null;
let wallLight = null;
let flashSprite = null;
let leafGrad = null;
let ballGrad = null;
let baseGrad = null;
let stemGrad = null;

// Leaf hinge: angle in radians from vertical, integrated with fixed substeps of wall time.
const spring = { a: 1.5 * (Math.PI / 180), v: 0 };

function rodTip(t) {
  const E = { x: 1235, y: -60 };
  const X = { x: 1290, y: -100 };
  if (t < ROD_IN_AT) return E;
  if (t < ROD_IN_AT + ROD_IN_DUR) {
    const u = easeOutCubic((t - ROD_IN_AT) / ROD_IN_DUR);
    return { x: lerp(E.x, ROD_HOLD.x, u), y: lerp(E.y, ROD_HOLD.y, u) };
  }
  if (t < ROD_OUT_AT) return { x: ROD_HOLD.x, y: ROD_HOLD.y + Math.sin(t * 1.3) * 2 };
  if (t < ROD_OUT_AT + ROD_OUT_DUR) {
    const u = easeInCubic((t - ROD_OUT_AT) / ROD_OUT_DUR);
    return { x: lerp(ROD_HOLD.x, X.x, u), y: lerp(ROD_HOLD.y, X.y, u) };
  }
  return X;
}

// Induced charge at the cap: grows only in the last stretch of the approach, dumps to zero
// the instant the finger grounds the metal.
const PROX_HOLD = clamp01(1 - (Math.hypot(ROD_HOLD.x - BALL.x, ROD_HOLD.y - BALL.y) - 60) / 110);
function chargeQ(t) {
  const tip = rodTip(t);
  const d = Math.hypot(tip.x - BALL.x, tip.y - BALL.y);
  if (t < GROUND_AT) return Q_MAX * clamp01(1 - (d - 60) / 110);
  return Q_MAX * PROX_HOLD * Math.exp(-22 * (t - GROUND_AT));
}

function leafTarget(t) {
  const qn = clamp01(chargeQ(t) / Q_MAX);
  const deg = 1.5 + (MAX_HALF - 1.5) * qn + 1.3 * Math.sin(t * 1.4) * (1 - qn);
  return (deg * Math.PI) / 180;
}

function handPos(t) {
  const S = { x: 1400, y: 320 };
  const F = { x: 1440, y: 340 };
  if (t < HAND_AT) return S;
  if (t < HAND_AT + 0.35) {
    const u = easeOutCubic((t - HAND_AT) / 0.35);
    return { x: lerp(S.x, TOUCH.x, u), y: lerp(S.y, TOUCH.y, u) };
  }
  if (t < HAND_LEAVE) return { x: TOUCH.x, y: TOUCH.y };
  if (t < HAND_LEAVE + 1.15) {
    const u = easeInCubic((t - HAND_LEAVE) / 1.15);
    return { x: lerp(TOUCH.x, F.x, u), y: lerp(TOUCH.y, F.y, u) };
  }
  return F;
}

function capsule(x1, y1, x2, y2, r) {
  ctx.lineWidth = r * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / DESIGN_W, H / DESIGN_H);
  if (!(U > 0.35)) U = 0.5;

  // Static backdrop in screen space: sage wall, soft light, bench, base, case shadow.
  bgLayer = document.createElement('canvas');
  bgLayer.width = canvas.width;
  bgLayer.height = canvas.height;
  const b = bgLayer.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.fillStyle = '#b6bcae';
  b.fillRect(0, 0, W, H);
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  wallLight = b.createRadialGradient(dx(900), dy(330), 40 * U, dx(900), dy(330), 520 * U);
  wallLight.addColorStop(0, 'rgba(255, 252, 238, 0.5)');
  wallLight.addColorStop(1, 'rgba(255, 252, 238, 0)');
  b.fillStyle = wallLight;
  b.fillRect(0, 0, W, H);
  // Case shadow on the wall
  b.fillStyle = 'rgba(50, 58, 48, 0.16)';
  b.beginPath();
  b.roundRect(dx(CASE.l) + 12 * U, dy(CASE.t) + 22 * U, (CASE.r - CASE.l) * U, (CASE.b - CASE.t) * U, 16 * U);
  b.fill();
  b.fillStyle = 'rgba(50, 58, 48, 0.1)';
  b.beginPath();
  b.roundRect(dx(CASE.l) + 22 * U, dy(CASE.t) + 40 * U, (CASE.r - CASE.l) * U, (CASE.b - CASE.t) * U, 16 * U);
  b.fill();
  // Bench
  b.fillStyle = '#5a4030';
  b.fillRect(0, dy(656), W, H - dy(656));
  b.fillStyle = 'rgba(255, 240, 210, 0.14)';
  b.fillRect(0, dy(656), W, 2 * U);
  // Brass base block with engraved label
  baseGrad = b.createLinearGradient(0, dy(612), 0, dy(656));
  baseGrad.addColorStop(0, '#c09640');
  baseGrad.addColorStop(0.5, '#a9822f');
  baseGrad.addColorStop(1, '#7c5d1e');
  b.fillStyle = baseGrad;
  b.beginPath();
  b.roundRect(dx(700), dy(612), 400 * U, 44 * U, 6 * U);
  b.fill();
  b.fillStyle = 'rgba(255, 244, 200, 0.35)';
  b.fillRect(dx(700), dy(613), 400 * U, 1.5 * U);
  if ('letterSpacing' in b) b.letterSpacing = '3px';
  b.font = `500 ${Math.round(12.5 * U)}px ${SANS}`;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillStyle = '#4a3510';
  b.fillText('GOLD-LEAF ELECTROSCOPE', dx(900), dy(638));
  if ('letterSpacing' in b) b.letterSpacing = '0px';

  // Vignette over everything.
  vignette = ctx.createRadialGradient(W / 2, H * 0.44, Math.min(W, H) * 0.3, W / 2, H * 0.44, Math.max(W, H) * 0.78);
  vignette.addColorStop(0.6, 'rgba(45, 52, 44, 0)');
  vignette.addColorStop(1, 'rgba(45, 52, 44, 0.22)');

  // Discharge flash sprite.
  flashSprite = document.createElement('canvas');
  flashSprite.width = 160;
  flashSprite.height = 160;
  const f = flashSprite.getContext('2d');
  const fg = f.createRadialGradient(80, 80, 4, 80, 80, 78);
  fg.addColorStop(0, 'rgba(210, 235, 255, 0.85)');
  fg.addColorStop(0.45, 'rgba(160, 205, 255, 0.3)');
  fg.addColorStop(1, 'rgba(160, 205, 255, 0)');
  f.fillStyle = fg;
  f.fillRect(0, 0, 160, 160);

  // Cached gradients in design coordinates (used under the scene transform).
  leafGrad = ctx.createLinearGradient(0, 0, 0, LEAF_LEN);
  leafGrad.addColorStop(0, '#e8bc55');
  leafGrad.addColorStop(0.55, '#c49a3a');
  leafGrad.addColorStop(1, '#8a6a1e');
  ballGrad = ctx.createRadialGradient(dx(892), dy(159), 3 * U, dx(900), dy(168), 32 * U);
  ballGrad.addColorStop(0, '#f2d488');
  ballGrad.addColorStop(0.55, '#b98e35');
  ballGrad.addColorStop(1, '#6e4f16');
  stemGrad = ctx.createLinearGradient(dx(896), 0, dx(904), 0);
  stemGrad.addColorStop(0, '#d8b25c');
  stemGrad.addColorStop(0.5, '#b28a3a');
  stemGrad.addColorStop(1, '#8a6620');
}

function drawStemAndBall(t) {
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  ctx.fillStyle = stemGrad;
  ctx.fillRect(dx(895.5), dy(194), 9 * U, (PIVOT.y - 194) * U);
  ctx.fillStyle = 'rgba(70, 50, 10, 0.35)';
  ctx.fillRect(dx(902.5), dy(194), 2 * U, (PIVOT.y - 194) * U);
  // Pivot block
  ctx.fillStyle = '#8a6a24';
  ctx.beginPath();
  ctx.roundRect(dx(PIVOT.x - 14), dy(PIVOT.y - 10), 28 * U, 14 * U, 3 * U);
  ctx.fill();
  // Ball terminal
  ctx.beginPath();
  ctx.arc(dx(BALL.x), dy(BALL.y), BALL.r * U, 0, TAU);
  ctx.fillStyle = ballGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 42, 10, 0.5)';
  ctx.lineWidth = 1.5 * U;
  ctx.stroke();
  // Slow travelling glint
  const ga = -2.4 + t * 0.5;
  ctx.beginPath();
  ctx.arc(dx(BALL.x), dy(BALL.y), 17 * U, ga, ga + 0.5);
  ctx.strokeStyle = 'rgba(255, 246, 214, 0.6)';
  ctx.lineWidth = 3 * U;
  ctx.stroke();
}

function drawLeaves(t) {
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? -1 : 1;
    const qn = clamp01(chargeQ(t) / Q_MAX);
    const sway = (1.3 * Math.sin(t * 1.4 + i * 2.6) * (1 - qn) * Math.PI) / 180;
    ctx.save();
    ctx.translate(dx(PIVOT.x), dy(PIVOT.y));
    ctx.rotate(dir * (spring.a + sway));
    ctx.scale(U, U);
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(10, 52, 8, 130, 2, LEAF_LEN);
    ctx.bezierCurveTo(-6, 130, -9, 52, 0, 2);
    ctx.closePath();
    ctx.fillStyle = leafGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 242, 196, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0.5, LEAF_LEN - 8);
    ctx.stroke();
    // Travelling glint along the leaf
    const gp = ((t * 95 + i * 97) % 260) - 20;
    if (gp > 0 && gp < LEAF_LEN - 26) {
      const bell = Math.sin(Math.PI * clamp01(gp / LEAF_LEN));
      ctx.strokeStyle = `rgba(255, 250, 222, ${(0.75 * bell).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, gp);
      ctx.lineTo(0.6, Math.min(gp + 26, LEAF_LEN - 2));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGlass() {
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  const w = (CASE.r - CASE.l) * U;
  const h = (CASE.b - CASE.t) * U;
  // Interior depth tint (behind the leaves)
  ctx.fillStyle = 'rgba(70, 90, 74, 0.14)';
  ctx.beginPath();
  ctx.roundRect(dx(CASE.l), dy(CASE.t), w, h, 12 * U);
  ctx.fill();
}

function drawGlassFront() {
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  const w = (CASE.r - CASE.l) * U;
  const h = (CASE.b - CASE.t) * U;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(dx(CASE.l), dy(CASE.t), w, h, 12 * U);
  ctx.fillStyle = 'rgba(232, 242, 236, 0.13)';
  ctx.fill();
  ctx.clip();
  // Two sheen bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.save();
  ctx.translate(dx(CASE.l + 90), dy(CASE.t - 40));
  ctx.rotate(0.42);
  ctx.fillRect(0, 0, 16 * U, h * 1.6);
  ctx.translate(60 * U, 0);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(0, 0, 8 * U, h * 1.6);
  ctx.restore();
  ctx.restore();
  // Frame and bushing
  ctx.strokeStyle = '#8a6a24';
  ctx.lineWidth = 7 * U;
  ctx.beginPath();
  ctx.roundRect(dx(CASE.l), dy(CASE.t), w, h, 12 * U);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.3)';
  ctx.lineWidth = 1.5 * U;
  ctx.beginPath();
  ctx.roundRect(dx(CASE.l + 5), dy(CASE.t + 5), w - 10 * U, h - 10 * U, 8 * U);
  ctx.stroke();
  ctx.fillStyle = '#3a332c';
  ctx.beginPath();
  ctx.arc(dx(900), dy(CASE.t), 11 * U, 0, TAU);
  ctx.fill();
}

function drawRod(t) {
  const tip = rodTip(t);
  const ax = ROD_AXIS.x / Math.hypot(ROD_AXIS.x, ROD_AXIS.y);
  const ay = ROD_AXIS.y / Math.hypot(ROD_AXIS.x, ROD_AXIS.y);
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  const tx = dx(tip.x);
  const ty = dy(tip.y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2c2622';
  capsule(tx, ty, tx + ax * 252 * U, ty + ay * 252 * U, 12 * U);
  ctx.strokeStyle = '#b28a3a';
  capsule(tx + ax * 192 * U, ty + ay * 192 * U, tx + ax * 216 * U, ty + ay * 216 * U, 14 * U);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  capsule(tx - 3 * U, ty - 3 * U, tx + ax * 180 * U, ty + ay * 180 * U, 4 * U);
}

// Pointing hand seen from the back of the hand: index extended to the cap, three curled
// knuckles, tucked thumb, wool sleeve running off the right edge. All offsets from the tip.
function drawHand(t) {
  const p = handPos(t);
  if (p.x > DESIGN_W + 120) return;
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  const ox = p.x - TOUCH.x;
  const oy = p.y - TOUCH.y;
  const bob = p.x === TOUCH.x && p.y === TOUCH.y ? Math.sin(t * 5) * 1.5 : 0;
  const X = (d) => dx(d + ox);
  const Y = (d) => dy(d + oy + bob);
  ctx.lineCap = 'round';
  // Sleeve first (behind the hand)
  ctx.strokeStyle = '#37302a';
  capsule(X(1128), Y(182), X(1310), Y(216), 54 * U);
  ctx.strokeStyle = '#57503f';
  capsule(X(1128), Y(178), X(1150), Y(181), 55 * U);
  // Hand
  ctx.strokeStyle = '#6e5140';
  capsule(X(882), Y(150), X(1002), Y(170), 15 * U); // index
  capsule(X(1030), Y(180), X(1112), Y(196), 40 * U); // palm
  capsule(X(988), Y(204), X(1030), Y(222), 16 * U); // thumb, tucked
  ctx.beginPath();
  ctx.arc(X(1014), Y(142), 16 * U, 0, TAU);
  ctx.arc(X(1043), Y(138), 15 * U, 0, TAU);
  ctx.arc(X(1070), Y(136), 14.5 * U, 0, TAU);
  ctx.fillStyle = '#6e5140';
  ctx.fill();
  // Fingernail on the extended index
  ctx.fillStyle = 'rgba(240, 222, 205, 0.55)';
  ctx.beginPath();
  ctx.ellipse(X(892), Y(148), 5 * U, 4 * U, -0.2, 0, TAU);
  ctx.fill();
}

function drawSpark(t) {
  if (t <= 5.86 || t >= 6.5) return;
  const g = Math.sin(Math.PI * clamp01((t - 5.86) / 0.64));
  const g2 = g * g;
  const dx = (d) => W / 2 + (d - DESIGN_W / 2) * U;
  const dy = (d) => H / 2 + (d - DESIGN_H / 2) * U;
  const size = (46 + 26 * g2) * 2 * U;
  ctx.globalAlpha = 0.55 * g2;
  ctx.drawImage(flashSprite, dx(882) - size / 2, dy(150) - size / 2, size, size);
  ctx.globalAlpha = 1;
  const pts = [
    [884, 146],
    [896, 132],
    [903, 143],
    [914, 126],
  ];
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e6f4ff';
  ctx.globalAlpha = 0.28 * g;
  capsule(dx(pts[0][0]), dy(pts[0][1]), dx(pts[3][0]), dy(pts[3][1]), 4);
  ctx.globalAlpha = 0.95 * g;
  ctx.lineWidth = 2.5 * U;
  ctx.beginPath();
  ctx.moveTo(dx(pts[0][0]), dy(pts[0][1]));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(dx(pts[i][0]), dy(pts[i][1]));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

let lastCharge = '';
let lastSpread = '';

function render(t) {
  ctx.drawImage(bgLayer, 0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(U, U);
  ctx.translate(-DESIGN_W / 2, -DESIGN_H / 2);
  drawGlass();
  drawStemAndBall(t);
  drawLeaves(t);
  drawGlassFront();
  drawRod(t);
  drawHand(t);
  drawSpark(t);
  ctx.restore();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const q = chargeQ(t);
  const ctxt = `${q.toFixed(1)} nC`;
  if (ctxt !== lastCharge) {
    chargeEl.textContent = ctxt;
    lastCharge = ctxt;
  }
  const stxt = `${Math.abs(Math.round((2 * spring.a * 180) / Math.PI))}°`;
  if (stxt !== lastSpread) {
    spreadEl.textContent = stxt;
    lastSpread = stxt;
  }
}

let t0 = null;
let last = null;
function frame(now) {
  if (t0 === null) {
    t0 = now;
    last = now;
  }
  const t = (now - t0) / 1000;
  let dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  const target = leafTarget(t);
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    spring.v += (SPRING_K * (target - spring.a) - SPRING_DAMP * spring.v) * h;
    spring.a += spring.v * h;
  }
  render(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  layout();
  t0 = null;
  last = null;
});

new ResizeObserver(layout).observe(hero);
