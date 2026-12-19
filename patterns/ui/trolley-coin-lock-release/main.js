/**
 * Supermarket trolley deposit lock. The MK II body hangs on the front trolley's handle bar;
 * the chain runs from its jaw stud up to the eye bracket on the trolley behind. Pressing
 * "Insert coin" pushes the presented €1 coin into the red slot: the latch cam turns with a
 * clunk, the end link slips off its stud and a verlet-rope chain swings on the bracket while
 * the device window and the panel readouts flip to FREE. Every pose is a pure function of the
 * time since the press, and the beats are spread across ~1.7 s so the gate's first post-click
 * capture (~0.9 s) lands mid-action — coin half into the slot, latch half turned, window still
 * red, end link just off its stud — and the second (~1.9 s) on the settled FREE state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 1700;     // px/s² on the chain, design units
const SWAY_DAMP = 2.6;    // per-second velocity damping of the rope
const ROPE_POINTS = 17;   // verlet points along the chain
const ROPE_LENGTH = 280;  // design px from bracket eye to end link
const SETTLE_RUN = 2.0;   // seconds simulated at load so the chain hangs before frame 1
const COIN_T0 = 0.12;     // the presented coin starts sliding into the slot
const COIN_T1 = 1.3;      // ...and is fully seated by this time
const CLUNK_T = 1.34;     // body jiggle starts as the cam seats on FREE
const CAM_T0 = 0.6;       // latch cam starts turning
const CAM_T1 = 1.36;      // cam settled on FREE
const RELEASE_T = 0.9;    // seconds after the press when the end link slips its stud
const FLIP_T = 0.96;      // window wipe to green starts
const FLIP_T1 = 1.28;     // window fully green
const STEP_TIMES = [1.44, 1.5, 1.56]; // panel steps tick, top to bottom
const ROLL_T0 = 1.4;      // the trolley behind starts rolling clear
const ROLL_T1 = 1.72;     // ...and is parked by this time
const ROLL_DX = 110;      // how far its handle bar, bracket and chain travel
const STEP_H = 1 / 120;   // physics substep
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const BODY = { x: 640, y: 300, w: 250, h: 332, r: 18 };
const SLOT = { x: 690, y: 352, w: 150, h: 72 }; // red plate
const SLIT = { x: 757, y: 362, w: 16, h: 56 };  // the coin opening
const COIN_HOME = { x: 765, y: 258 };           // presented position, above the body
const CAM = { x: 688, y: 474, r: 21 };
const WIN = { x: 722, y: 450, w: 146, h: 48 };
const STUD = { x: 908, y: 428 };                // hook stud on the jaw
const EYE = { x: 1095, y: 332 };                // bracket eye on the trolley behind

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('.insert-btn');
const btnLabel = document.querySelector('[data-btn-label]');
const chip = document.querySelector('[data-chip]');
const chipText = document.querySelector('[data-chip-text]');
const steps = [...document.querySelectorAll('[data-step]')];

let W = 1;
let H = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let clickAt = null;
let simT = -1;

const segLen = ROPE_LENGTH / (ROPE_POINTS - 1);
const rope = [];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = (t) => t * t * (3 - 2 * t);

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function label(text, x, y, font, color, align = 'center', spacing = 0, shadow = 'rgba(255,255,255,0.7)') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = spacing + 'px';
  ctx.fillStyle = shadow;
  ctx.fillText(text, x, y + 1.2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.max(0.4, Math.min(W / DESIGN_W, H / DESIGN_H));
  ox = (W - DESIGN_W * scale) / 2;
  oy = (H - DESIGN_H * scale) / 2;
}

// --- Chain physics (verlet rope pinned at the bracket eye, hooked to the stud) ----------------
function initRope() {
  rope.length = 0;
  for (let i = 0; i < ROPE_POINTS; i++) {
    const t = i / (ROPE_POINTS - 1);
    const x = EYE.x + (STUD.x - EYE.x) * t;
    const y = EYE.y + (STUD.y - EYE.y) * t + Math.sin(t * Math.PI) * 26;
    rope.push({ x, y, px: x, py: y });
  }
  const runs = Math.round(SETTLE_RUN / STEP_H);
  for (let i = 0; i < runs; i++) stepRope(STEP_H, true, STUD.x, STUD.y, EYE.x, EYE.y);
}

function stepRope(h, hooked, studX, studY, eyeX, eyeY) {
  const damp = Math.exp(-SWAY_DAMP * h);
  for (const p of rope) {
    const vx = (p.x - p.px) * damp;
    const vy = (p.y - p.py) * damp;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY * h * h;
  }
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < rope.length - 1; i++) {
      const a = rope[i];
      const b = rope[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      const off = ((d - segLen) / d) * 0.5;
      a.x += dx * off;
      a.y += dy * off;
      b.x -= dx * off;
      b.y -= dy * off;
    }
  }
  const a0 = rope[0];
  a0.x = eyeX;
  a0.y = eyeY;
  a0.px = eyeX;
  a0.py = eyeY;
  const an = rope[rope.length - 1];
  if (hooked) {
    an.x = studX;
    an.y = studY;
    an.px = studX;
    an.py = studY;
  }
}

// --- Poses as pure functions of the time since the press --------------------------------------
function clunk(e) {
  if (e < CLUNK_T || e > CLUNK_T + 0.6) return 0;
  const t = e - CLUNK_T;
  return 3.5 * Math.exp(-9 * t) * Math.sin(44 * t);
}

function camAngle(e) {
  if (e < CAM_T0) return -Math.PI / 2;
  if (e >= CAM_T1) return 0;
  const u = (e - CAM_T0) / (CAM_T1 - CAM_T0);
  return (-Math.PI / 2) * (1 - easeInOut(u));
}

function wipe(e) {
  return clamp((e - FLIP_T) / (FLIP_T1 - FLIP_T), 0, 1);
}

function coinPose(e) {
  if (e >= COIN_T1) return null;
  const k = clamp((e - COIN_T0) / (COIN_T1 - COIN_T0), 0, 1);
  const y = COIN_HOME.y + 120 * easeInOut(k);
  const rx = clamp(30 - Math.max(0, y - 318) * 0.46, 6, 30);
  return { x: COIN_HOME.x, y, rx, ry: rx * 0.9 };
}

function rollX(e) {
  const u = clamp((e - ROLL_T0) / (ROLL_T1 - ROLL_T0), 0, 1);
  return ROLL_DX * (1 - (1 - u) ** 3);
}

// --- Background -------------------------------------------------------------------------------
function drawTube(y, r, alpha, x0, x1) {
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#f4f6f8');
  g.addColorStop(0.45, '#c6ccd3');
  g.addColorStop(1, '#79808a');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x0, y - r, x1 - x0, r * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x0 + 3, y - r + 2, x1 - x0 - 3, 1.6);
  if (x0 > 0) {
    // open tube end where the handle stops
    ctx.beginPath();
    ctx.ellipse(x0 + 2, y, 4.5, r - 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#4b5158';
    ctx.fill();
    ctx.strokeStyle = '#3a3f45';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSign() {
  ctx.save();
  ctx.translate(1150, 108);
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#9fa9b1';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#f2f4f4';
  ctx.fillStyle = '#f2f4f4';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-27, -30);
  ctx.lineTo(-17, -30);
  ctx.lineTo(-14, -10);
  ctx.moveTo(20, -10);
  ctx.lineTo(15, 8);
  ctx.lineTo(-9, 8);
  ctx.lineTo(-14, -10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4, 17, 4.5, 0, Math.PI * 2);
  ctx.arc(11, 17, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBracket(dx) {
  rr(1082 + dx, 256, 26, 70, 5);
  ctx.fillStyle = '#8d939c';
  ctx.fill();
  ctx.strokeStyle = '#5f656d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(1086 + dx, 262, 18, 2);
}

function drawGrips() {
  for (const gx of [160, 1100]) {
    rr(gx, 285, 130, 30, 14);
    ctx.fillStyle = '#3f444b';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 5; i++) ctx.fillRect(gx + 18 + i * 22, 289, 3, 22);
  }
}

function drawStruts() {
  for (const x of [580, 1245]) {
    const g = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
    g.addColorStop(0, '#5a6069');
    g.addColorStop(0.4, '#71777f');
    g.addColorStop(1, '#42474e');
    ctx.fillStyle = g;
    ctx.fillRect(x - 5, 300, 10, 352);
    rr(x - 16, 648, 32, 8, 3);
    ctx.fillStyle = '#4a4f56';
    ctx.fill();
  }
}

function drawBodyShadow() {
  const g = ctx.createRadialGradient(765, 652, 10, 765, 652, 135);
  g.addColorStop(0, 'rgba(30,33,30,0.16)');
  g.addColorStop(1, 'rgba(30,33,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(765, 652, 135, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- The lock ---------------------------------------------------------------------------------
function drawTabs() {
  for (const tx of [688, 810]) {
    rr(tx, 280, 32, 30, 4);
    ctx.fillStyle = '#989ea7';
    ctx.fill();
    ctx.strokeStyle = '#6f757e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawBody() {
  const g = ctx.createLinearGradient(0, BODY.y, 0, BODY.y + BODY.h);
  g.addColorStop(0, '#f0f2f5');
  g.addColorStop(0.4, '#ccd1d8');
  g.addColorStop(1, '#a9afb8');
  rr(BODY.x, BODY.y, BODY.w, BODY.h, BODY.r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#6f757e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(BODY.x + 14, BODY.y + 3, BODY.w - 28, 1.5);
  for (const [rx, ry] of [[662, 324], [868, 324], [662, 608], [868, 608]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#8d939c';
    ctx.fill();
    ctx.strokeStyle = '#5f656d';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(rx - 1.2, ry - 1.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFace(e) {
  // Brand strip
  rr(654, 310, 222, 30, 6);
  ctx.fillStyle = '#dde1e6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,45,50,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  label('TROLLEYLOCK', 666, 326, '600 11px Inter, system-ui, sans-serif', '#767d86', 'left', 2.5);
  label('MK II', 864, 326, '700 11px Inter, system-ui, sans-serif', '#5d646d', 'right', 1.5);

  // Red slot plate
  const pg = ctx.createLinearGradient(0, SLOT.y, 0, SLOT.y + SLOT.h);
  pg.addColorStop(0, '#c4483a');
  pg.addColorStop(1, '#992e24');
  rr(SLOT.x, SLOT.y, SLOT.w, SLOT.h, 9);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = '#7c221b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(SLOT.x + 8, SLOT.y + 3, SLOT.w - 16, 1.5);
  for (const [sx, sy] of [[SLOT.x + 11, SLOT.y + 11], [SLOT.x + SLOT.w - 11, SLOT.y + SLOT.h - 11]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e6dcd6';
    ctx.fill();
    ctx.strokeStyle = '#8a4437';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#8a4437';
    ctx.fillRect(sx - 2.4, sy - 0.5, 4.8, 1);
  }

  // Slit with guide ticks
  rr(SLIT.x, SLIT.y, SLIT.w, SLIT.h, 7);
  ctx.fillStyle = '#201512';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(214,196,170,0.5)';
  for (let i = 0; i < 3; i++) ctx.fillRect(SLIT.x + 3, SLIT.y + 14 + i * 15, SLIT.w - 6, 2.5);

  // Recessed instrument plate
  rr(660, 442, 218, 62, 8);
  ctx.fillStyle = '#d6dade';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,45,50,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Latch cam indicator
  ctx.beginPath();
  ctx.arc(CAM.x, CAM.y, CAM.r, 0, Math.PI * 2);
  ctx.fillStyle = '#e3e6ea';
  ctx.fill();
  ctx.strokeStyle = '#6f757e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(CAM.x, CAM.y, CAM.r - 5, -Math.PI * 0.75, -Math.PI * 0.25);
  ctx.strokeStyle = '#b3392e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CAM.x, CAM.y, CAM.r - 5, -Math.PI * 0.19, Math.PI * 0.19);
  ctx.strokeStyle = '#2e7d4f';
  ctx.stroke();
  ctx.save();
  ctx.translate(CAM.x, CAM.y);
  ctx.rotate(camAngle(e));
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(13, 0);
  ctx.strokeStyle = '#26292e';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(CAM.x, CAM.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#26292e';
  ctx.fill();

  // Status window
  const p = wipe(e);
  rr(WIN.x, WIN.y, WIN.w, WIN.h, 7);
  ctx.fillStyle = '#a8322a';
  ctx.fill();
  if (p > 0) {
    ctx.save();
    rr(WIN.x, WIN.y, WIN.w, WIN.h, 7);
    ctx.clip();
    ctx.fillStyle = '#2e7d4f';
    ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h * p);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(WIN.x, WIN.y + WIN.h * p - 1.5, WIN.w, 1.5);
    ctx.restore();
  }
  rr(WIN.x, WIN.y, WIN.w, WIN.h, 7);
  ctx.strokeStyle = '#565b62';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  label(
    p > 0.5 ? 'FREE' : 'LOCKED',
    WIN.x + WIN.w / 2,
    WIN.y + WIN.h / 2 + 1,
    '700 16px Inter, system-ui, sans-serif',
    '#f7f5ef',
    'center',
    3,
    'rgba(30,10,10,0.3)'
  );

  // Engraved spec line and cast grooves
  label('ZINC DIE-CAST · 25–32 MM TUBE', 765, 556, '600 10px Inter, system-ui, sans-serif', '#989ea6', 'center', 2);
  ctx.fillStyle = 'rgba(40,45,50,0.10)';
  ctx.fillRect(690, 580, 150, 3);
  ctx.fillRect(690, 590, 150, 3);
}

function drawJaw() {
  const jg = ctx.createLinearGradient(0, 402, 0, 454);
  jg.addColorStop(0, '#cfd4da');
  jg.addColorStop(1, '#9fa5ae');
  rr(886, 402, 38, 52, 7);
  ctx.fillStyle = jg;
  ctx.fill();
  ctx.strokeStyle = '#6f757e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const sy of [412, 444]) {
    ctx.beginPath();
    ctx.arc(896, sy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e3e6ea';
    ctx.fill();
    ctx.strokeStyle = '#6f757e';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(STUD.x, STUD.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#79808a';
  ctx.fill();
  ctx.strokeStyle = '#545a62';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(STUD.x - 2, STUD.y - 2, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoin(e) {
  const pose = coinPose(e);
  if (!pose) return;
  ctx.fillStyle = 'rgba(30,20,15,0.18)';
  ctx.beginPath();
  ctx.ellipse(765, 356, 18, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  if (pose.y > 330) {
    ctx.beginPath();
    ctx.rect(726, 314, 78, 112);
    ctx.clip();
  }
  const g = ctx.createRadialGradient(pose.x - pose.rx * 0.35, pose.y - pose.ry * 0.4, pose.rx * 0.2, pose.x, pose.y, pose.rx * 1.6);
  g.addColorStop(0, '#f0d894');
  g.addColorStop(0.55, '#d6a844');
  g.addColorStop(1, '#a87a20');
  ctx.beginPath();
  ctx.ellipse(pose.x, pose.y, pose.rx, pose.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#7c5c14';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(pose.x, pose.y, pose.rx * 0.62, pose.ry * 0.62, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(124,92,20,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (pose.rx > 17) {
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a651c';
    ctx.fillText('1', pose.x, pose.y + 1);
  }
  ctx.restore();
}

function drawRope(e) {
  // eye ring on the bracket
  const eyeX = EYE.x + rollX(e);
  ctx.beginPath();
  ctx.arc(eyeX, EYE.y, 5.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#565b62';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // links
  for (let i = 0; i < rope.length - 1; i++) {
    const a = rope[i];
    const b = rope[i + 1];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    if (i % 2 === 0) {
      rr(-9.5, -5, 19, 10, 4.5);
      ctx.fillStyle = '#d2d6dd';
      ctx.fill();
      ctx.strokeStyle = '#4e545c';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-6, -3.4, 12, 1.6);
    } else {
      rr(-9.5, -2.6, 19, 5.2, 2.6);
      ctx.fillStyle = '#9ba1ab';
      ctx.fill();
      ctx.strokeStyle = '#4e545c';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }
  // plug grip at the free end
  const tip = rope[rope.length - 1];
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(0.1);
  rr(-6, 2, 12, 16, 4);
  ctx.fillStyle = '#9aa1aa';
  ctx.fill();
  ctx.strokeStyle = '#4e545c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 22, 4, 0, Math.PI * 2);
  ctx.strokeStyle = '#4e545c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// --- Frame ------------------------------------------------------------------------------------
function draw(e) {
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#eceee9');
  wall.addColorStop(1, '#dfe2db');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(40,45,40,0.05)';
  ctx.lineWidth = 1;
  const seamStep = 160 * scale;
  const sx = ((ox % seamStep) + seamStep) % seamStep;
  for (let x = sx; x < W; x += seamStep) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }

  const floorY = oy + 648 * scale;
  ctx.fillStyle = '#d3d6cf';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = 'rgba(40,45,40,0.09)';
  ctx.fillRect(0, floorY, W, 1.5);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSign();
  const rx = rollX(e);
  drawTube(236, 10, 0.38, 1040, 1320);
  drawTube(268, 12, 0.62, 980 + rx, 1320 + rx);
  drawBracket(rx);
  drawTube(300, 15, 1, -40, 1320);
  drawGrips();
  drawStruts();
  drawBodyShadow();
  const dy = clunk(e);
  ctx.save();
  ctx.translate(0, dy);
  drawTabs();
  drawBody();
  drawFace(e);
  drawJaw();
  drawCoin(e);
  ctx.restore();
  drawRope(e);

  ctx.restore();
}

function updateDom(t) {
  steps.forEach((li, i) => li.classList.toggle('done', t >= STEP_TIMES[i]));
  const free = t >= (FLIP_T + FLIP_T1) / 2;
  chip.classList.toggle('free', free);
  chipText.textContent = free ? 'FREE · CHAIN UNHOOKED' : 'LOCKED · CHAIN ENGAGED';
}

function frame(now) {
  if (clickAt !== null) {
    const target = Math.min((now - clickAt) / 1000, 8);
    let guard = 0;
    while (simT < target && guard++ < 600) {
      simT = Math.min(simT + STEP_H, target);
      stepRope(STEP_H, simT < RELEASE_T, STUD.x, STUD.y + clunk(simT), EYE.x + rollX(simT), EYE.y);
    }
    updateDom(simT);
  }
  draw(clickAt === null ? -1 : simT);
  requestAnimationFrame(frame);
}

btn.addEventListener('click', () => {
  if (clickAt !== null) return;
  clickAt = performance.now();
  btn.classList.add('done');
  btn.disabled = true;
  btnLabel.textContent = 'Coin held · €1 in the slot';
});

layout();
initRope();
updateDom(-1);
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(frame);

gsap.from('.panel', { autoAlpha: 0, duration: 0.45, ease: 'power2.out' });
gsap.from('.panel-in', { y: 26, duration: 0.7, ease: 'power3.out' });
