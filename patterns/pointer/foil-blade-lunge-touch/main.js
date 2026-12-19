/**
 * Foil on spring steel.
 *
 * The blade is an angle-chain: the grip direction turns toward the aim point and every
 * following segment aligns with the one ahead of it at a fixed angular rate, so the shaft
 * bows and whips behind fast moves instead of tracking rigidly. One press runs the fencing
 * phrase as a keyed timeline: the lunge (the tip flicks past the plate and depresses on it),
 * the coach's parry crossing steel with sparks and ripples, then the riposte that lands the
 * touch and fires the scoring lamp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASIS_W = 1280; // design space width, scaled to fit the viewport
const BASIS_H = 720; // design space height
const NODES = 22; // points along the blade
const SEG = 19.6; // design px per blade segment
const BASE_RATE = 14; // rad/s the grip direction turns toward the aim point
const LINK_RATE = 22; // rad/s each segment aligns with the one before it
const SAG = 0.010; // rad of droop added per segment
const SWAY_R = 6; // px of idle sway around the aim point
const PARRY_AT = 0.55; // s into the phrase when the coach's blade crosses ours
const REPOSTE_AT = 1.42; // s when the riposte begins
const TOUCH_AT = 1.72; // s when the tip lands and the lamp fires
const SPARK_COUNT = 30;
const RIPPLE_SPEED = 360; // px/s of the parry's ring ripples
// ---------------------------------------------------------------------------------------------

const GRIP = { x: 320, y: 604 };
const REST_TIP = { x: 636, y: 344 };
const DISC = { x: 660, y: 378, r: 150 };
const LAMP = { x: 1080, y: 160 };
const LENS_R = 64;
const COACH_ROOT = { x: 1180, y: 462 };
const COACH_REST = { x: 641, y: 586 };
const COACH_PARRY = { x: 640, y: 340 };
const COACH_LEN = 553;

// Tip targets for the phrase, keyed on seconds since the press.
const LUNGE_KEYS = [
  [0.0, 636, 344],
  [0.16, 692, 306],
  [0.34, 684, 408],
  [0.42, 660, 378],
];
const KNOCK_KEYS = [
  [PARRY_AT, 660, 378],
  [0.63, 700, 318],
];
const RIPOSTE_KEYS = [
  [REPOSTE_AT, 700, 318],
  [1.56, 716, 398],
  [1.66, 668, 362],
  [TOUCH_AT, 660, 378],
];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const scoreEl = document.querySelector('[data-score]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
const wrapPi = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

let width = 1;
let height = 1;
let scaleU = 1;
let offX = 0;
let offY = 0;

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scaleU = Math.min(width / BASIS_W, height / BASIS_H);
  offX = (width - BASIS_W * scaleU) / 2;
  offY = (height - BASIS_H * scaleU) / 2;
}
window.addEventListener('resize', layout);
layout();

// --- Blade chain (angle chain) ----------------------------------------------------------------
const blade = [];
for (let i = 0; i < NODES - 1; i++) {
  const a = Math.atan2(REST_TIP.y - GRIP.y, REST_TIP.x - GRIP.x);
  blade.push({ dx: Math.cos(a), dy: Math.sin(a) });
}
const points = [];
for (let i = 0; i < NODES; i++) points.push({ x: GRIP.x, y: GRIP.y });
let tipSpeed = 0;
let prevTipTarget = { x: REST_TIP.x, y: REST_TIP.y };

function turnToward(seg, tx, ty, rate, dt) {
  const cur = Math.atan2(seg.dy, seg.dx);
  const want = Math.atan2(ty, tx);
  const delta = wrapPi(want - cur);
  const step = clamp(delta, -rate * dt, rate * dt);
  seg.dx = Math.cos(cur + step);
  seg.dy = Math.sin(cur + step);
}

function solveBlade(target, dt) {
  // Grip direction chases the aim; each later segment chases the one before it, slower,
  // plus a touch of droop. Fast targets boost the rates so the shaft whips.
  const aim = { x: target.x - GRIP.x, y: target.y - GRIP.y };
  const aimLen = Math.max(1, Math.hypot(aim.x, aim.y));
  const boost = 1 + Math.min(1.6, tipSpeed / 700);
  turnToward(blade[0], aim.x, aim.y, BASE_RATE * boost, dt);
  for (let i = 1; i < blade.length; i++) {
    turnToward(blade[i], blade[i - 1].dx, blade[i - 1].dy, LINK_RATE * boost, dt);
    // droop
    const a = Math.atan2(blade[i].dy, blade[i].dx) + SAG;
    blade[i].dx = Math.cos(a);
    blade[i].dy = Math.sin(a);
  }
  let px = GRIP.x;
  let py = GRIP.y;
  for (let i = 0; i < blade.length; i++) {
    points[i].x = px;
    points[i].y = py;
    px += blade[i].dx * SEG;
    py += blade[i].dy * SEG;
  }
  points[NODES - 1].x = px;
  points[NODES - 1].y = py;
}

// --- Phrase (keyed on seconds since the press) ------------------------------------------------
let clickT = null;
let contact = false;
let parried = false;
let touched = false;
let touchT = 0;
const sparks = [];
const ripples = [];

function keyTarget(keys, tc) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0, y0] = keys[i];
    const [t1, x1, y1] = keys[i + 1];
    if (tc >= t0 && tc <= t1) {
      const u = ease((tc - t0) / Math.max(0.0001, t1 - t0));
      return { x: lerp(x0, x1, u), y: lerp(y0, y1, u) };
    }
  }
  const last = keys[keys.length - 1];
  return { x: last[1], y: last[2] };
}

function tipTarget(tc, nowS) {
  const sway = {
    x: Math.sin(nowS * 0.8) * SWAY_R,
    y: Math.cos(nowS * 0.63) * SWAY_R * 0.8,
  };
  if (clickT === null || tc < 0) {
    return { x: REST_TIP.x + sway.x, y: REST_TIP.y + sway.y };
  }
  if (tc <= 0.42) return keyTarget(LUNGE_KEYS, tc);
  if (tc < PARRY_AT) return { x: DISC.x, y: DISC.y };
  if (tc <= 0.63) return keyTarget(KNOCK_KEYS, tc);
  if (tc < REPOSTE_AT) {
    const wob = Math.sin(tc * 26) * 4 * Math.exp(-(tc - 0.63) * 2.6);
    return { x: 700 + wob, y: 318 + wob * 0.6 };
  }
  if (tc <= TOUCH_AT) return keyTarget(RIPOSTE_KEYS, tc);
  const rest2 = Math.exp(-(tc - TOUCH_AT) * 2.2);
  return { x: DISC.x + Math.sin(nowS * 2.1) * 2 * rest2, y: DISC.y + Math.cos(nowS * 1.7) * 2 * rest2 };
}

function contactNow(tc) {
  if (clickT === null) return false;
  return (tc >= 0.42 && tc < PARRY_AT) || tc >= TOUCH_AT;
}

function coachPose(tc) {
  const restA = Math.atan2(COACH_REST.y - COACH_ROOT.y, COACH_REST.x - COACH_ROOT.x);
  const parryA = restA + wrapPi(
    Math.atan2(COACH_PARRY.y - COACH_ROOT.y, COACH_PARRY.x - COACH_ROOT.x) - restA
  );
  let a = restA;
  if (clickT !== null && tc >= 0.50) {
    if (tc < 0.62) a = restA + wrapPi(parryA - restA) * ease((tc - 0.50) / 0.12);
    else if (tc < REPOSTE_AT) a = parryA + Math.sin(tc * 54) * 0.012 * Math.exp(-(tc - 0.62) * 2.4);
    else if (tc < 1.74) a = parryA + wrapPi(restA - parryA) * ease((tc - REPOSTE_AT) / 0.32);
  }
  return { x: COACH_ROOT.x + Math.cos(a) * COACH_LEN, y: COACH_ROOT.y + Math.sin(a) * COACH_LEN };
}

function segIntersect(p1, p2, p3, p4) {
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / den;
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: p1.x + d1x * t, y: p1.y + d1y * t };
}

function burst(x, y) {
  for (let i = 0; i < SPARK_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 130 + Math.random() * 390;
    sparks.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 70,
      life: 0,
      max: 1.3 + Math.random() * 0.6,
    });
  }
  for (let i = 0; i < 3; i++) {
    ripples.push({ x, y, r: 8, life: 0, delay: i * 0.09 });
  }
}

// --- Pointer / press --------------------------------------------------------------------------
const pointer = { x: REST_TIP.x, y: REST_TIP.y, seen: false };
stage.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX - offX) / scaleU;
  pointer.y = (e.clientY - offY) / scaleU;
  pointer.seen = true;
});
stage.addEventListener('pointerdown', (e) => {
  const nowS = performance.now() / 1000;
  if (clickT === null || nowS - clickT > 3) {
    clickT = nowS;
    parried = false;
    touched = false;
    contact = false;
    scoreEl.textContent = '4 \u2014 3';
    scoreEl.classList.remove('hot');
  }
});

// --- Drawing ----------------------------------------------------------------------------------
function drawWall() {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#131519');
  g.addColorStop(1, '#0a0c10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // faint wall panel seams
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (const x of [180, 470, 850, 1240]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 612);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloor() {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  ctx.fillStyle = '#15181e';
  ctx.fillRect(-offX / scaleU, 612, BASIS_W + (2 * offX) / scaleU, BASIS_H - 612 + 200);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-offX / scaleU, 612);
  ctx.lineTo(BASIS_W + offX / scaleU, 612);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = -100; x < BASIS_W + 200; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 616);
    ctx.lineTo(x - 16, 660);
    ctx.stroke();
  }
  // en-garde line ticks
  ctx.strokeStyle = 'rgba(240,236,226,0.28)';
  ctx.lineWidth = 3;
  for (const x of [560, 760]) {
    ctx.beginPath();
    ctx.moveTo(x, 612);
    ctx.lineTo(x, 648);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDisc() {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  // stand
  ctx.fillStyle = '#1c1f26';
  ctx.fillRect(DISC.x - 5, 520, 10, 92);
  ctx.fillStyle = '#232730';
  ctx.beginPath();
  ctx.ellipse(DISC.x, 614, 54, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // face
  const face = ctx.createRadialGradient(DISC.x - 40, DISC.y - 50, 20, DISC.x, DISC.y, DISC.r);
  face.addColorStop(0, '#32373f');
  face.addColorStop(1, '#1d2026');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(DISC.x, DISC.y, DISC.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (const [rr, a] of [[120, 0.1], [90, 0.13], [60, 0.16]]) {
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(DISC.x, DISC.y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8503c';
  ctx.beginPath();
  ctx.arc(DISC.x, DISC.y, 8, 0, Math.PI * 2);
  ctx.fill();
  // specular
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(DISC.x, DISC.y, DISC.r - 16, Math.PI * 1.08, Math.PI * 1.42);
  ctx.stroke();
  // touch flash
  if (touched) {
    const age = (performance.now() / 1000) - touchT;
    const k = Math.max(0, 1 - age / 0.9);
    if (k > 0) {
      ctx.strokeStyle = `rgba(255,93,71,${0.8 * k})`;
      ctx.lineWidth = 6 + 10 * k;
      ctx.beginPath();
      ctx.arc(DISC.x, DISC.y, DISC.r - 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLamp(nowS) {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  // ceiling rod
  ctx.fillStyle = '#1a1d24';
  ctx.fillRect(LAMP.x - 7, 0, 14, 62);
  const lit = touched;
  if (lit) {
    const glow = ctx.createRadialGradient(LAMP.x, LAMP.y, 10, LAMP.x, LAMP.y, 200);
    glow.addColorStop(0, 'rgba(255,70,48,0.34)');
    glow.addColorStop(1, 'rgba(255,70,48,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(LAMP.x - 210, LAMP.y - 210, 420, 420);
    ctx.strokeStyle = 'rgba(255,80,60,0.16)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = LENS_R + 10;
      const r1 = r0 + 44 + (i % 3) * 14;
      ctx.beginPath();
      ctx.moveTo(LAMP.x + Math.cos(a) * r0, LAMP.y + Math.sin(a) * r0);
      ctx.lineTo(LAMP.x + Math.cos(a) * r1, LAMP.y + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  // housing
  ctx.fillStyle = '#14171d';
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(LAMP.x - 85, LAMP.y - 92, 170, 196, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0d0f13';
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 76, 0, Math.PI * 2);
  ctx.fill();
  // lens
  const lens = ctx.createRadialGradient(LAMP.x, LAMP.y - 6, 4, LAMP.x, LAMP.y, LENS_R);
  if (lit) {
    lens.addColorStop(0, '#fff7f2');
    lens.addColorStop(0.35, '#ff5b41');
    lens.addColorStop(1, '#8e150e');
  } else {
    lens.addColorStop(0, '#4a1613');
    lens.addColorStop(1, '#260b0a');
  }
  ctx.fillStyle = lens;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, LENS_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? 'rgba(255,150,130,0.7)' : 'rgba(110,40,36,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (!lit) {
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(LAMP.x, LAMP.y, LENS_R - 12, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,236,226,0.4)';
  ctx.font = '500 13px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOUCH', LAMP.x, LAMP.y + 92);
  ctx.restore();
}

function steelStroke(buildPath, widthMain, widthCore) {
  buildPath();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(12,15,20,0.4)';
  ctx.lineWidth = widthMain + 3;
  ctx.stroke();
  ctx.strokeStyle = '#d6dce4';
  ctx.lineWidth = widthMain;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(252,254,255,0.85)';
  ctx.lineWidth = widthCore;
  ctx.stroke();
}

function drawFoil(nowS, target) {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  // rest stand under the grip
  ctx.fillStyle = '#1c1f26';
  ctx.fillRect(GRIP.x - 4, 590, 8, 22);
  ctx.fillStyle = '#232730';
  ctx.beginPath();
  ctx.ellipse(GRIP.x, 614, 40, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // blade
  steelStroke(() => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < NODES; i++) ctx.lineTo(points[i].x, points[i].y);
  }, 5.5, 2);
  // contact bloom + depression marks
  if (contact) {
    const tip = points[NODES - 1];
    const bloom = ctx.createRadialGradient(tip.x, tip.y, 1, tip.x, tip.y, 20);
    bloom.addColorStop(0, 'rgba(255,244,230,0.95)');
    bloom.addColorStop(0.4, 'rgba(255,180,110,0.55)');
    bloom.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(tip.x - 20, tip.y - 20, 40, 40);
  }
  // bell guard
  const gx = points[2].x;
  const gy = points[2].y;
  const ga = Math.atan2(blade[1].dy, blade[1].dx);
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  ctx.arc(gx, gy, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,30,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,24,30,0.35)';
  ctx.beginPath();
  ctx.arc(gx + Math.cos(ga) * 6, gy + Math.sin(ga) * 6, 10, 0, Math.PI * 2);
  ctx.fill();
  // french grip behind the guard
  const bdx = -blade[0].dx;
  const bdy = -blade[0].dy;
  steelStroke(() => {
    ctx.beginPath();
    ctx.moveTo(GRIP.x, GRIP.y);
    ctx.lineTo(GRIP.x + bdx * 46, GRIP.y + bdy * 46);
  }, 9, 3);
  ctx.strokeStyle = 'rgba(20,16,12,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 4; i++) {
    const wx = GRIP.x + bdx * (i * 10);
    const wy = GRIP.y + bdy * (i * 10);
    ctx.beginPath();
    ctx.moveTo(wx - bdy * 6, wy + bdx * 6);
    ctx.lineTo(wx + bdy * 6, wy - bdx * 6);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(GRIP.x + bdx * 52, GRIP.y + bdy * 52, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoach(cTip) {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  // coach stand
  ctx.fillStyle = '#1c1f26';
  ctx.fillRect(COACH_ROOT.x - 4, 496, 8, 116);
  ctx.fillStyle = '#232730';
  ctx.beginPath();
  ctx.ellipse(COACH_ROOT.x, 614, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const a = Math.atan2(cTip.y - COACH_ROOT.y, cTip.x - COACH_ROOT.x);
  steelStroke(() => {
    ctx.beginPath();
    ctx.moveTo(COACH_ROOT.x, COACH_ROOT.y);
    ctx.lineTo(cTip.x, cTip.y);
  }, 5.5, 2);
  // bell guard near the tip
  const bx = cTip.x - Math.cos(a) * 48;
  const by = cTip.y - Math.sin(a) * 48;
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  ctx.arc(bx, by, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,30,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // grip beyond the root
  steelStroke(() => {
    ctx.beginPath();
    ctx.moveTo(COACH_ROOT.x, COACH_ROOT.y);
    ctx.lineTo(COACH_ROOT.x + Math.cos(a + Math.PI) * -46, COACH_ROOT.y + Math.sin(a + Math.PI) * -46);
  }, 9, 3);
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(COACH_ROOT.x + Math.cos(a + Math.PI) * -52, COACH_ROOT.y + Math.sin(a + Math.PI) * -52, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSparksRipples(dt) {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.life += dt;
    if (rp.life < rp.delay) continue;
    const age = rp.life - rp.delay;
    if (age > 0.85) { ripples.splice(i, 1); continue; }
    rp.r += RIPPLE_SPEED * dt;
    ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - age / 0.85)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life += dt;
    if (s.life > s.max) { sparks.splice(i, 1); continue; }
    const sub = 3;
    const h = Math.min(dt / sub, 0.02);
    for (let k = 0; k < sub; k++) {
      s.vy += 260 * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
    }
    const k = 1 - s.life / s.max;
    const hot = k > 0.55;
    ctx.strokeStyle = hot ? `rgba(255,244,230,${0.9 * k})` : `rgba(255,179,71,${0.85 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.018, s.y - s.vy * 0.018);
    ctx.stroke();
    ctx.fillStyle = hot ? `rgba(255,255,255,${0.9 * k})` : `rgba(255,179,71,${0.8 * k})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette() {
  const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.36, width / 2, height / 2, Math.max(width, height) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function setState(text, hot) {
  if (stateEl.textContent !== text) stateEl.textContent = text;
  stateEl.classList.toggle('hot', !!hot);
}

// --- Frame loop -------------------------------------------------------------------------------
let lastT = performance.now();
function frame(nowMs) {
  const nowS = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastT) / 1000);
  lastT = nowMs;
  const tc = clickT === null ? null : nowS - clickT;

  // events
  if (clickT !== null) {
    if (!parried && tc >= PARRY_AT) {
      parried = true;
      const hit = segIntersect(GRIP, points[NODES - 1], COACH_ROOT, coachPose(tc));
      if (hit) burst(hit.x, hit.y);
      else burst(660, 350);
      setState('steel rings', false);
    }
    if (!touched && tc >= TOUCH_AT) {
      touched = true;
      touchT = nowS;
      burst(DISC.x, DISC.y);
      scoreEl.textContent = '5 \u2014 3';
      scoreEl.classList.add('hot');
      setState('touch \u00b7 lamp', true);
    }
    if (!touched && parried && tc < REPOSTE_AT) setState('steel rings', false);
    else if (!touched && tc >= REPOSTE_AT) setState('riposte', false);
    else if (!parried && tc >= 0) setState('lunge', false);
    else if (clickT !== null && tc < 0) setState('en garde', false);
  } else {
    setState('en garde', false);
  }
  contact = contactNow(tc);
  const coachTipNow = coachPose(tc === null ? -1 : tc);
  const target = tipTarget(tc === null ? -1 : tc, nowS);
  tipSpeed = Math.hypot(target.x - prevTipTarget.x, target.y - prevTipTarget.y) / Math.max(dt, 0.001);
  prevTipTarget = target;

  drawWall();
  drawFloor();
  drawDisc();
  drawLamp(nowS);
  drawCoach(coachTipNow);
  solveBlade(target, dt);
  drawFoil(nowS, target);
  drawSparksRipples(dt);
  drawVignette();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
