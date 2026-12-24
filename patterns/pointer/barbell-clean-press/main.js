import gsap from 'gsap';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const cueLabel = document.getElementById('cueLabel');
const valPhase = document.getElementById('valPhase');
const valFlex = document.getElementById('valFlex');
const valTremor = document.getElementById('valTremor');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DESIGN_W = 1280;
const DESIGN_H = 720;
const FLOOR_Y = 556;
const BAR_CX = 642;
const BAR_HALF_SPAN = 196; // inner collar to center; outer plates clear copy & tremor meter cleanly
const BAR_Y_FLOOR = 486;   // 20/25kg plate radius 70 sits cleanly on FLOOR_Y=556
const BAR_Y_RACK = 304;
const BAR_Y_LOCKOUT = 148;

// Tunable constants mirrored in pattern.json
const MAX_DRAG_PX = 260;
const WHIP_AMPLITUDE = 36;
const TREMOR_INTENSITY = 1.0;

const state = {
  dragging: false,
  pointerId: null,
  startY: 0,
  startX: 0,
  targetPull: 0,
  pull: 0,          // smoothed normalized lift [0..1]
  pullVel: 0,
  barBend: 0,       // elastic plate droop (+ = ends droop down while center rises)
  barBendVel: 0,
  barTilt: 0,
  jitterX: 0,
  jitterY: 0,
  tremor: 0,        // [0..1]
  chalkBurst: 0,
  dropImpact: 0,
  time: 0,
  lateralSway: 0,   // user horizontal resistance while overhead
};

// Waveform history for live Tremor Meter oscilloscope
const WAVE_LEN = 64;
const waveHist = new Float32Array(WAVE_LEN);

// Chalk dust particles (pre-allocated pool)
const CHALK_COUNT = 54;
const chalks = Array.from({ length: CHALK_COUNT }, (_, i) => ({
  x: BAR_CX + ((i * 37) % 340) - 170,
  y: BAR_Y_FLOOR - ((i * 19) % 28),
  vx: (((i * 17) % 100) / 100 - 0.5) * 42,
  vy: -14 - ((i * 29) % 44),
  r: 2 + (i % 5) * 1.4,
  baseAlpha: 0.16 + (i % 4) * 0.08,
  life: (i % 11) / 11,
}));

// Offscreen procedural rubber-grit floor texture (baked once for 60fps!)
let rubberPattern = null;
function buildRubberTexture() {
  const off = document.createElement('canvas');
  off.width = 160;
  off.height = 120;
  const o = off.getContext('2d');
  o.fillStyle = '#1b1c1f';
  o.fillRect(0, 0, off.width, off.height);
  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1900; i++) {
    const x = rand() * off.width;
    const y = rand() * off.height;
    const sz = rand() < 0.78 ? 1.1 : 1.9;
    const pick = rand();
    if (pick < 0.45) o.fillStyle = `rgba(92, 95, 102, ${0.28 + rand() * 0.3})`;
    else if (pick < 0.76) o.fillStyle = `rgba(176, 170, 158, ${0.14 + rand() * 0.22})`;
    else if (pick < 0.9) o.fillStyle = `rgba(148, 86, 56, ${0.18 + rand() * 0.22})`;
    else o.fillStyle = `rgba(232, 226, 214, ${0.18 + rand() * 0.24})`;
    o.fillRect(x, y, sz, sz);
  }
  rubberPattern = ctx.createPattern(off, 'repeat');
}

// Offscreen subtle concrete wall texture
let concreteCanvas = null;
function buildConcreteWall() {
  concreteCanvas = document.createElement('canvas');
  concreteCanvas.width = 320;
  concreteCanvas.height = 180;
  const o = concreteCanvas.getContext('2d');
  o.fillStyle = '#1c1d20';
  o.fillRect(0, 0, 320, 180);
  let s = 1993;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    o.fillStyle = `rgba(${v},${v},${v},${0.015 + rand() * 0.025})`;
    o.fillRect(rand() * 320, rand() * 180, 1 + rand() * 2, 1 + rand() * 2);
  }
}

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;
let width = DESIGN_W;
let height = DESIGN_H;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  viewScale = Math.min(width / DESIGN_W, height / DESIGN_H);
  // Fill viewport smoothly while never clipping copy/gauge/plates
  const cover = Math.max(width / DESIGN_W, height / DESIGN_H);
  viewScale = cover > viewScale * 1.18 ? viewScale : cover;
  offsetX = (width - DESIGN_W * viewScale) * 0.5;
  offsetY = (height - DESIGN_H * viewScale) * 0.5;
  draw();
}

function getPhase() {
  if (state.pull < 0.24) return 'setup';
  if (state.pull < 0.8) return 'whip';
  return 'lockout';
}

function updateHUD() {
  const phase = getPhase();
  const flexMm = Math.round(Math.abs(state.barBend) * 0.92);
  const tremorPct = Math.round(gsap.utils.clamp(0, 99, state.tremor * 100));
  valFlex.textContent = `${flexMm} mm`;
  valTremor.textContent = `${tremorPct}%`;

  if (phase === 'setup') {
    valPhase.textContent = 'SET-UP';
    cueLabel.textContent = 'Drag Upward to Pull';
  } else if (phase === 'whip') {
    valPhase.textContent = 'CLEAN WHIP';
    cueLabel.textContent = 'Keep Pulling to Lockout';
  } else {
    valPhase.textContent = 'LOCKOUT!';
    cueLabel.textContent = 'Hold Steady · Fight Tremor';
  }
}

// --- Pointer Drag Handlers ---
stage.addEventListener('pointerdown', (e) => {
  state.dragging = true;
  state.pointerId = e.pointerId;
  state.startY = e.clientY;
  state.startX = e.clientX;
  stage.classList.add('dragging');
  try {
    stage.setPointerCapture(e.pointerId);
  } catch {
    // ignore synthetic events
  }
});

window.addEventListener('pointermove', (e) => {
  if (!state.dragging) return;
  const dy = state.startY - e.clientY; // positive when dragging upward
  const dx = e.clientX - state.startX;
  const nextPull = gsap.utils.clamp(0, 1, dy / (MAX_DRAG_PX * viewScale));
  const delta = nextPull - state.targetPull;
  state.targetPull = nextPull;
  state.lateralSway = gsap.utils.clamp(-1, 1, dx / 180);
  // Upward snap velocity adds crisp elastic whip impulse
  state.barBendVel += delta * 240;
  if (Math.abs(delta) > 0.015) state.chalkBurst = Math.min(1, state.chalkBurst + Math.abs(delta) * 2.2);
});

const releaseDrag = () => {
  if (!state.dragging) return;
  state.dragging = false;
  stage.classList.remove('dragging');
  if (state.pull > 0.25) {
    // Heavy iron release back to rubber deck
    gsap.to(state, {
      targetPull: 0,
      duration: 0.42,
      ease: 'bounce.out',
      onComplete() {
        state.dropImpact = 1;
        state.chalkBurst = 1;
      },
    });
  } else {
    gsap.to(state, { targetPull: 0, duration: 0.22, ease: 'power2.out' });
  }
};
window.addEventListener('pointerup', releaseDrag);
window.addEventListener('pointercancel', releaseDrag);

// --- Rendering ---
function drawBackgroundAndFloor() {
  // Architectural concrete backdrop
  const wallGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  wallGrad.addColorStop(0, '#141518');
  wallGrad.addColorStop(0.55, '#1f2024');
  wallGrad.addColorStop(1, '#151619');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-160, -160, DESIGN_W + 320, FLOOR_Y + 162);

  // Subtle concrete grain tile
  if (concreteCanvas) {
    ctx.save();
    ctx.globalAlpha = 0.52;
    for (let x = -120; x < DESIGN_W + 120; x += 320) {
      for (let y = -60; y < FLOOR_Y; y += 180) ctx.drawImage(concreteCanvas, x, y);
    }
    ctx.restore();
  }

  // Board-form architectural seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 220; x < DESIGN_W; x += 220) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FLOOR_Y);
    ctx.stroke();
  }

  // Overhead industrial softbox light cone centered on lifter
  const cone = ctx.createRadialGradient(BAR_CX, 68, 22, BAR_CX, 320, 440);
  cone.addColorStop(0, 'rgba(255, 240, 214, 0.24)');
  cone.addColorStop(0.45, 'rgba(235, 216, 188, 0.08)');
  cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = cone;
  ctx.fillRect(BAR_CX - 480, 0, 960, FLOOR_Y + 40);

  // Faint overhead light fixture bar
  ctx.fillStyle = '#0e0f11';
  ctx.fillRect(BAR_CX - 150, 0, 300, 12);
  ctx.fillStyle = 'rgba(255, 244, 224, 0.72)';
  ctx.fillRect(BAR_CX - 122, 11, 244, 3);

  // Subtle wall chalk smudge halo near rack height
  const smudge = ctx.createRadialGradient(BAR_CX, 340, 10, BAR_CX, 340, 190);
  smudge.addColorStop(0, 'rgba(238, 234, 226, 0.065)');
  smudge.addColorStop(1, 'rgba(238, 234, 226, 0)');
  ctx.fillStyle = smudge;
  ctx.fillRect(BAR_CX - 200, 140, 400, 380);

  // --- Speckled Rubber-Grit Lifting Platform ---
  ctx.save();
  ctx.fillStyle = rubberPattern || '#1b1c1f';
  ctx.fillRect(-160, FLOOR_Y, DESIGN_W + 320, DESIGN_H - FLOOR_Y + 180);

  // Subtle depth shading on rubber floor
  const floorShade = ctx.createLinearGradient(0, FLOOR_Y, 0, DESIGN_H);
  floorShade.addColorStop(0, 'rgba(255, 248, 232, 0.08)');
  floorShade.addColorStop(0.18, 'rgba(0, 0, 0, 0.14)');
  floorShade.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
  ctx.fillStyle = floorShade;
  ctx.fillRect(-160, FLOOR_Y, DESIGN_W + 320, DESIGN_H - FLOOR_Y + 180);

  // Perspective center oak deck strip beneath lifter
  ctx.beginPath();
  ctx.moveTo(BAR_CX - 135, FLOOR_Y);
  ctx.lineTo(BAR_CX + 135, FLOOR_Y);
  ctx.lineTo(BAR_CX + 185, DESIGN_H + 10);
  ctx.lineTo(BAR_CX - 185, DESIGN_H + 10);
  ctx.closePath();
  const oak = ctx.createLinearGradient(BAR_CX - 160, FLOOR_Y, BAR_CX + 160, DESIGN_H);
  oak.addColorStop(0, '#3a2c20');
  oak.addColorStop(0.5, '#4c3a2b');
  oak.addColorStop(1, '#2a1f16');
  ctx.fillStyle = oak;
  ctx.fill();

  // Steel edge trim framing oak strip
  ctx.strokeStyle = 'rgba(218, 214, 206, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(BAR_CX - 135, FLOOR_Y);
  ctx.lineTo(BAR_CX - 185, DESIGN_H + 10);
  ctx.moveTo(BAR_CX + 135, FLOOR_Y);
  ctx.lineTo(BAR_CX + 185, DESIGN_H + 10);
  ctx.stroke();

  // Horizon steel angle iron seam
  ctx.fillStyle = '#0d0e10';
  ctx.fillRect(-160, FLOOR_Y - 2, DESIGN_W + 320, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(-160, FLOOR_Y + 2, DESIGN_W + 320, 1.5);

  // Ground contact shadows under bumper plates (fade higher as bar lifts)
  const heightNorm = state.pull;
  const shAlpha = Math.max(0.14, 0.65 * (1 - heightNorm * 0.72));
  const shRx = 48 + heightNorm * 36;
  const drawPlateShadow = (sx) => {
    const sg = ctx.createRadialGradient(sx, FLOOR_Y + 20, 6, sx, FLOOR_Y + 20, shRx);
    sg.addColorStop(0, `rgba(0, 0, 0, ${shAlpha})`);
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, FLOOR_Y + 20, shRx, 14 + heightNorm * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPlateShadow(BAR_CX - BAR_HALF_SPAN - 36);
  drawPlateShadow(BAR_CX + BAR_HALF_SPAN + 36);
  ctx.restore();
}

function drawLifter(barY, gripHalfW) {
  const p = state.pull;
  // Kinematic posture interpolation: set-up hinge -> rack dip -> tall lockout
  const hipY = p < 0.5
    ? gsap.utils.interpolate(456, 396, p / 0.5) + Math.sin((p / 0.5) * Math.PI) * 18
    : gsap.utils.interpolate(396, 368, (p - 0.5) / 0.5);
  const shoulderY = p < 0.5
    ? gsap.utils.interpolate(382, 332, p / 0.5)
    : gsap.utils.interpolate(332, 272, (p - 0.5) / 0.5);
  const headY = shoulderY - 38;
  const footY = FLOOR_Y + 18;
  const stanceW = 54 + (p < 0.75 ? Math.sin(p * Math.PI * 1.3) * 16 : 4);
  const kneeX = 68 + (p < 0.5 ? (1 - p) * 14 : Math.sin((1 - p) * Math.PI) * 20);
  const kneeY = hipY + (footY - hipY) * 0.48;

  ctx.save();
  ctx.translate(BAR_CX + state.jitterX * 0.35, state.jitterY * 0.3);

  // Subtle floor shadow under boots
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, footY + 4, stanceW + 32, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (quads & calves in slate compression gear)
  const drawLeg = (side) => {
    const hx = side * 24;
    const kx = side * kneeX * 0.72;
    const fx = side * stanceW;
    // Thigh
    ctx.strokeStyle = '#25282e';
    ctx.lineWidth = 30;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hipY);
    ctx.lineTo(kx, kneeY);
    ctx.stroke();
    // Calf
    ctx.strokeStyle = '#202328';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(kx, kneeY);
    ctx.lineTo(fx, footY - 8);
    ctx.stroke();
    // Lifting shoe
    ctx.fillStyle = '#0f1012';
    ctx.beginPath();
    ctx.roundRect(fx - 18, footY - 11, 36, 15, 5);
    ctx.fill();
    ctx.fillStyle = '#d94d26';
    ctx.fillRect(fx - 16, footY + 1, 32, 3);
  };
  drawLeg(-1);
  drawLeg(1);

  // Singlet torso (architectural rim-lit form)
  ctx.fillStyle = '#2c3037';
  ctx.beginPath();
  ctx.moveTo(-46, shoulderY);
  ctx.lineTo(46, shoulderY);
  ctx.lineTo(31, hipY + 14);
  ctx.lineTo(-31, hipY + 14);
  ctx.closePath();
  ctx.fill();

  // Singlet crimson-orange side stripes
  ctx.strokeStyle = '#e0502a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-36, shoulderY + 6);
  ctx.lineTo(-27, hipY + 8);
  ctx.moveTo(36, shoulderY + 6);
  ctx.lineTo(27, hipY + 8);
  ctx.stroke();

  // Heavy leather lifting belt with brass buckle
  ctx.fillStyle = '#151210';
  ctx.beginPath();
  ctx.roundRect(-34, hipY - 18, 68, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#d4a14a';
  ctx.beginPath();
  ctx.roundRect(-8, hipY - 15, 16, 12, 2);
  ctx.fill();

  // Head & neck (subtle overhead chin tuck at lockout)
  ctx.fillStyle = '#3c4048';
  ctx.fillRect(-10, headY + 12, 20, 26);
  ctx.fillStyle = '#474b54';
  ctx.beginPath();
  ctx.arc(0, headY, 21, 0, Math.PI * 2);
  ctx.fill();
  // Overhead rim highlight on crown & shoulders
  ctx.strokeStyle = 'rgba(255, 240, 214, 0.34)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, headY, 20, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-44, shoulderY + 1);
  ctx.lineTo(44, shoulderY + 1);
  ctx.stroke();

  // Articulated arms: straight hanging (set-up) -> high elbow rack -> straight vertical press
  const handY = barY - (p < 0.2 ? 0 : 2);
  const drawArm = (side) => {
    const sx = side * 44;
    const hx = side * gripHalfW;
    let ex, ey;
    if (p < 0.35) {
      // Straight pull down to bar
      ex = (sx + hx) * 0.52 + side * 12;
      ey = (shoulderY + handY) * 0.5;
    } else if (p < 0.78) {
      // Front-rack whip catch: elbows shoot out and down-forward distinctly below bar
      const t = (p - 0.35) / 0.43;
      ex = sx + side * (56 + Math.sin(t * Math.PI) * 16);
      ey = shoulderY + 34 - Math.sin(t * Math.PI) * 8;
    } else {
      // Straight locked-out vertical drive
      const t = (p - 0.78) / 0.22;
      ex = gsap.utils.interpolate(sx + side * 32, (sx + hx) * 0.52, t);
      ey = gsap.utils.interpolate(shoulderY - 12, (shoulderY + handY) * 0.5, t);
    }

    ctx.strokeStyle = '#383c44';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, shoulderY + 4);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = '#484d57';
    ctx.lineWidth = 13.5;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(hx, handY);
    ctx.stroke();

    // Wrist wraps (crimson/white)
    ctx.fillStyle = '#e0502a';
    ctx.beginPath();
    ctx.arc(hx, handY + 7, 7, 0, Math.PI * 2);
    ctx.fill();
  };
  drawArm(-1);
  drawArm(1);

  ctx.restore();
}

function drawIronPlateStack(x, y, bendSlope, isRight, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(bendSlope * (isRight ? 1 : -1) * 0.85);

  const dir = isRight ? 1 : -1;

  // Inner calibrated steel collar
  ctx.fillStyle = '#a8adb4';
  ctx.beginPath();
  ctx.roundRect(dir > 0 ? 0 : -14, -18, 14, 36, 3);
  ctx.fill();
  ctx.fillStyle = '#3c4047';
  ctx.fillRect(dir > 0 ? 4 : -8, -14, 4, 28);

  // Stack of matte cast-iron & IPF calibrated bumper plates (side-elevation profile)
  const plates = [
    { off: 15, w: 22, r: 70, body: '#1f2226', rim: '#c9382e', label: '25' },
    { off: 39, w: 18, r: 70, body: '#24272c', rim: '#2e65ad', label: '20' },
    { off: 59, w: 15, r: 58, body: '#212429', rim: '#d99b26', label: '10' },
    { off: 76, w: 10, r: 42, body: '#2c3036', rim: '#e0ddd4', label: '5' },
  ];

  for (let i = 0; i < plates.length; i++) {
    const pl = plates[i];
    const px = dir > 0 ? pl.off : -pl.off - pl.w;
    // Beveled plate iron body
    const pg = ctx.createLinearGradient(0, -pl.r, 0, pl.r);
    pg.addColorStop(0, '#444850');
    pg.addColorStop(0.18, '#292c32');
    pg.addColorStop(0.5, '#191b1f');
    pg.addColorStop(0.84, '#26292f');
    pg.addColorStop(1, '#121316');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(px, -pl.r, pl.w, pl.r * 2, 4);
    ctx.fill();

    // Recessed calibrated color stripe
    ctx.fillStyle = pl.rim;
    ctx.fillRect(px + pl.w * 0.36, -pl.r + 3, pl.w * 0.28, pl.r * 2 - 6);

    // Metallic rim glint & iron edge bevel
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px + 0.5, -pl.r + 0.5, pl.w - 1, pl.r * 2 - 1, 3.5);
    ctx.stroke();

    // Crisp horizontal cast sheen highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(px + 2, -pl.r * 0.52, pl.w - 4, 6);
  }

  // Outer competition locking collar
  const cx = dir > 0 ? 89 : -103;
  ctx.fillStyle = '#c4c8cf';
  ctx.beginPath();
  ctx.roundRect(cx, -16, 14, 32, 3);
  ctx.fill();
  ctx.fillStyle = '#c9382e';
  ctx.fillRect(cx + 3, -12, 8, 24);

  // Extended steel sleeve cap
  const sx = dir > 0 ? 103 : -118;
  ctx.fillStyle = '#8b9099';
  ctx.fillRect(sx, -9, 15, 18);

  ctx.restore();
}

function drawBarbell(barY, bend, tilt) {
  const cx = BAR_CX + state.jitterX;
  const cy = barY + state.jitterY;
  const leftEndX = cx - BAR_HALF_SPAN;
  const rightEndX = cx + BAR_HALF_SPAN;
  const endDropL = bend - tilt * BAR_HALF_SPAN;
  const endDropR = bend + tilt * BAR_HALF_SPAN;

  // Motion-blur ghost whip echoes during chest whip or heavy lockout tremor!
  const echoAmt = Math.max(
    state.pull > 0.28 && state.pull < 0.8 ? 0.42 : 0,
    state.tremor > 0.45 ? (state.tremor - 0.3) * 0.6 : 0
  );
  if (echoAmt > 0.04) {
    for (let g = -1; g <= 1; g += 2) {
      const ghostBend = bend + g * (state.pull < 0.8 ? 22 : 10);
      ctx.save();
      ctx.globalAlpha = echoAmt * 0.38;
      ctx.strokeStyle = state.pull >= 0.8 ? '#ff5b36' : '#f4e6cf';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(leftEndX, cy + ghostBend - tilt * BAR_HALF_SPAN);
      ctx.quadraticCurveTo(cx, cy - ghostBend * 0.42, rightEndX, cy + ghostBend + tilt * BAR_HALF_SPAN);
      ctx.stroke();
      // Ghost plate silhouettes
      drawIronPlateStack(leftEndX, cy + ghostBend - tilt * BAR_HALF_SPAN, Math.abs(ghostBend) * 0.0085, false, 0.24);
      drawIronPlateStack(rightEndX, cy + ghostBend + tilt * BAR_HALF_SPAN, Math.abs(ghostBend) * 0.0085, true, 0.24);
      ctx.restore();
    }
  }

  // Tremor vibration jitter arcs flanking outer plates during lockout
  if (state.tremor > 0.5) {
    const vibAlpha = (state.tremor - 0.45) * 1.45;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 91, 54, ${Math.min(0.85, vibAlpha)})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const px = cx + side * (BAR_HALF_SPAN + 116);
      const py = cy + (side < 0 ? endDropL : endDropR);
      for (let k = 0; k < 3; k++) {
        const rad = 18 + k * 14 + Math.sin(state.time * 42 + k) * 4;
        const a0 = side > 0 ? -0.65 : Math.PI - 0.65;
        ctx.beginPath();
        ctx.arc(px, py, rad, a0, a0 + 1.3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Bent Olympic knurled steel bar shaft (cubic/quadratic elastic curve)
  const ctrlY = cy - bend * 0.42;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftEndX, cy + endDropL);
  ctx.quadraticCurveTo(cx, ctrlY, rightEndX, cy + endDropR);
  ctx.strokeStyle = '#9aa0a8';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Bright chrome top edge highlight
  ctx.beginPath();
  ctx.moveTo(leftEndX, cy + endDropL - 2);
  ctx.quadraticCurveTo(cx, ctrlY - 2, rightEndX, cy + endDropR - 2);
  ctx.strokeStyle = '#eef0f2';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Chalk-dusted knurling grip zones
  ctx.strokeStyle = 'rgba(244, 240, 232, 0.72)';
  ctx.lineWidth = 10;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(cx - 118, cy + (endDropL * 0.14));
  ctx.lineTo(cx - 64, cy - bend * 0.12);
  ctx.moveTo(cx + 64, cy - bend * 0.12);
  ctx.lineTo(cx + 118, cy + (endDropR * 0.14));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Whip measurement callout ribbon centered when flexing clearly
  if (Math.abs(bend) > 14 && state.pull > 0.24 && state.pull < 0.85) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 198, 92, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(leftEndX, cy - bend * 0.1);
    ctx.lineTo(rightEndX, cy - bend * 0.1);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#e09b28';
    ctx.beginPath();
    ctx.roundRect(cx - 56, cy - bend * 0.42 - 34, 112, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#121315';
    ctx.font = '800 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`WHIP +${Math.round(Math.abs(bend) * 0.92)} MM`, cx, cy - bend * 0.42 - 23);
    ctx.restore();
  }

  // Heavy calibrated bumper plate stacks at both ends
  const bendAngle = bend * 0.0092;
  drawIronPlateStack(leftEndX, cy + endDropL, bendAngle - tilt, false, 1);
  drawIronPlateStack(rightEndX, cy + endDropR, bendAngle + tilt, true, 1);

  // Chalked hands gripping bar on top of shaft
  const handGripX = 96;
  const handY = cy - bend * 0.12;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e8e4dc';
    ctx.beginPath();
    ctx.roundRect(cx + side * handGripX - 13, handY - 8, 26, 17, 6);
    ctx.fill();
    // Knuckle lines
    ctx.strokeStyle = 'rgba(50, 52, 58, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + side * handGripX - 5, handY - 6);
    ctx.lineTo(cx + side * handGripX - 5, handY + 7);
    ctx.moveTo(cx + side * handGripX + 4, handY - 6);
    ctx.lineTo(cx + side * handGripX + 4, handY + 7);
    ctx.stroke();
  }
}

function drawChalkParticles() {
  const boost = state.chalkBurst;
  ctx.save();
  for (let i = 0; i < CHALK_COUNT; i++) {
    const c = chalks[i];
    const alpha = c.baseAlpha * (0.28 + boost * 1.4) * (1 - c.life * 0.72);
    if (alpha <= 0.02) continue;
    ctx.fillStyle = `rgba(244, 240, 232, ${Math.min(0.62, alpha)})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r * (0.7 + boost * 0.9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTremorMeter() {
  const gx = 1004;
  const gy = 84;
  const gw = 228;
  const gh = 492;

  ctx.save();
  // Panel surface
  ctx.fillStyle = 'rgba(13, 14, 17, 0.84)';
  ctx.strokeStyle = state.tremor > 0.65 ? 'rgba(255, 91, 54, 0.72)' : 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 14);
  ctx.fill();
  ctx.stroke();

  // Header label
  ctx.fillStyle = 'rgba(240, 236, 228, 0.56)';
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TREMOR METER', gx + 20, gy + 28);

  const statusText = state.tremor > 0.7 ? 'REDLINE' : state.tremor > 0.35 ? 'LOADING' : 'CALM';
  ctx.fillStyle = state.tremor > 0.7 ? '#ff5b36' : state.tremor > 0.35 ? '#eab342' : '#73c68f';
  ctx.font = '800 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(statusText, gx + gw - 20, gy + 28);

  // Vertical segmented pressure bar (shifted slightly right to give left axis ticks room)
  const barX = gx + 48;
  const barY = gy + 56;
  const barW = 42;
  const barH = 290;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  const segs = 22;
  const segH = (barH - 12) / segs;
  const filledSegs = Math.round(state.tremor * segs);
  for (let i = 0; i < segs; i++) {
    const sy = barY + barH - 6 - (i + 1) * segH + 2;
    const ratio = (i + 1) / segs;
    const lit = i < filledSegs;
    if (!lit) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    } else if (ratio > 0.72) {
      ctx.fillStyle = '#ff4b2b';
    } else if (ratio > 0.42) {
      ctx.fillStyle = '#eba938';
    } else {
      ctx.fillStyle = '#6ec98a';
    }
    ctx.beginPath();
    ctx.roundRect(barX + 5, sy, barW - 10, segH - 3.5, 2);
    ctx.fill();
  }

  // Left-side axis scale ticks (zero overlap with readout!)
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240, 236, 228, 0.46)';
  ctx.textAlign = 'right';
  ctx.fillText('100', barX - 8, barY + 10);
  ctx.fillText('50', barX - 8, barY + barH * 0.5 + 3);
  ctx.fillText('0', barX - 8, barY + barH - 2);

  // Pointer needle beside bar
  const needleY = barY + barH - state.tremor * barH;
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath();
  ctx.moveTo(barX + barW + 4, needleY);
  ctx.lineTo(barX + barW + 14, needleY - 6);
  ctx.lineTo(barX + barW + 14, needleY + 6);
  ctx.closePath();
  ctx.fill();

  // Big clean Force % readout in open right column
  ctx.textAlign = 'left';
  ctx.fillStyle = state.tremor > 0.7 ? '#ff5b36' : '#f4efe6';
  ctx.font = '800 40px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
  ctx.fillText(`${Math.round(state.tremor * 100)}`, barX + barW + 24, barY + 98);
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240, 236, 228, 0.52)';
  ctx.fillText('FORCE %', barX + barW + 26, barY + 116);

  // Height zone guide markers cleanly separated from the Force % readout
  const zones = [
    { label: 'LOCKOUT', y: barY + 20, active: state.pull >= 0.8 },
    { label: 'CHEST', y: barY + 194, active: state.pull >= 0.24 && state.pull < 0.8 },
    { label: 'DECK', y: barY + barH - 12, active: state.pull < 0.24 },
  ];
  for (const z of zones) {
    ctx.fillStyle = z.active ? '#ff6236' : 'rgba(240, 236, 228, 0.34)';
    ctx.font = z.active ? '800 9.5px "Inter Var", system-ui, sans-serif' : '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillText(z.label, barX + barW + 26, z.y);
  }

  // Live fighting tremor oscilloscope box at bottom of meter
  const wx = gx + 20;
  const wy = gy + 368;
  const ww = gw - 40;
  const wh = 102;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 8);
  ctx.fill();
  ctx.stroke();

  // Center baseline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(wx + 8, wy + wh * 0.5);
  ctx.lineTo(wx + ww - 8, wy + wh * 0.5);
  ctx.stroke();

  // Waveform stroke
  ctx.strokeStyle = state.tremor > 0.7 ? '#ff5b36' : state.tremor > 0.35 ? '#eab342' : '#73c68f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < WAVE_LEN; i++) {
    const px = wx + 8 + (i / (WAVE_LEN - 1)) * (ww - 16);
    const py = wy + wh * 0.5 + waveHist[i] * (wh * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(240, 236, 228, 0.46)';
  ctx.font = '700 8.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRIP OSCILLATION', wx + 10, wy + 15);

  ctx.restore();
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#141517';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  // Subtle floor recoil shake on release impact
  if (state.dropImpact > 0.01) {
    ctx.translate(0, Math.sin(state.time * 55) * state.dropImpact * 6);
  }

  const barY = gsap.utils.interpolate(BAR_Y_FLOOR, BAR_Y_LOCKOUT, state.pull);
  drawBackgroundAndFloor();
  drawLifter(barY + state.jitterY, 96);
  drawBarbell(barY, state.barBend, state.barTilt);
  drawChalkParticles();
  drawTremorMeter();

  ctx.restore();
}

let lastNow = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time += dt;

  // Smooth pull approach toward user drag target
  const prevPull = state.pull;
  state.pull += (state.targetPull - state.pull) * Math.min(1, dt * 15);
  state.pullVel = (state.pull - prevPull) / Math.max(dt, 0.008);

  // Target whip curve: dramatic standing elastic whip in the chest-rack zone (pull ~ 0.35..0.75)
  const chestWhipBand = Math.pow(Math.max(0, Math.sin(gsap.utils.clamp(0, 1, (state.pull - 0.14) / 0.72) * Math.PI)), 1.2);
  const resonantFlex = chestWhipBand * WHIP_AMPLITUDE * (0.86 + Math.sin(state.time * 13.5) * 0.24);
  const lockoutFlex = state.pull > 0.8 ? 11 + Math.sin(state.time * 24) * 3.5 : 0;
  const targetBend = resonantFlex + lockoutFlex + state.pullVel * 18;

  // Spring-damper whip physics
  const k = 150;
  const d = 10.5;
  state.barBendVel += ((targetBend - state.barBend) * k - state.barBendVel * d) * dt;
  state.barBend += state.barBendVel * dt;

  // Tremor meter ramps strongly at chest load and redlines overhead at lockout!
  const targetTremor = state.pull < 0.2
    ? 0.04 + state.pull * 0.4
    : state.pull < 0.8
      ? 0.28 + ((state.pull - 0.2) / 0.6) * 0.26 + Math.sin(state.time * 9) * 0.04
      : 0.78 + ((state.pull - 0.8) / 0.2) * 0.16 + Math.sin(state.time * 15.2) * 0.065;
  state.tremor += (gsap.utils.clamp(0, 0.99, targetTremor * TREMOR_INTENSITY) - state.tremor) * Math.min(1, dt * 10);

  // Overhead fighting jitter (fights user pointer tilt!)
  if (state.pull > 0.78 && !reducedMotion) {
    const jAmp = (state.pull - 0.74) / 0.26;
    state.jitterX = (Math.sin(state.time * 31) * 5.2 + Math.cos(state.time * 49) * 3.2) * jAmp;
    state.jitterY = (Math.sin(state.time * 39) * 3.4 + Math.cos(state.time * 27) * 2.1) * jAmp;
    state.barTilt = (Math.sin(state.time * 17) * 0.042 + state.lateralSway * 0.04) * jAmp;
  } else {
    state.jitterX *= 0.8;
    state.jitterY *= 0.8;
    state.barTilt *= 0.82;
  }

  // Push tremor oscilloscope sample
  for (let i = 0; i < WAVE_LEN - 1; i++) waveHist[i] = waveHist[i + 1];
  const waveAmp = state.tremor * 0.92;
  waveHist[WAVE_LEN - 1] =
    (Math.sin(state.time * 28) * 0.55 + Math.cos(state.time * 47) * 0.45) * waveAmp;

  // Chalk burst particles respond to bar height & whip
  const barYNow = gsap.utils.interpolate(BAR_Y_FLOOR, BAR_Y_LOCKOUT, state.pull);
  state.chalkBurst = Math.max(chestWhipBand * 0.78, state.chalkBurst * Math.pow(0.28, dt));
  if (state.pull > 0.8) state.chalkBurst = Math.max(state.chalkBurst, 0.45);
  state.dropImpact *= Math.pow(0.04, dt);

  for (let i = 0; i < CHALK_COUNT; i++) {
    const c = chalks[i];
    c.life += dt * (0.28 + state.chalkBurst * 0.65);
    c.x += c.vx * dt * (0.25 + state.chalkBurst * 1.15);
    c.y += c.vy * dt * (0.22 + state.chalkBurst * 0.95);
    if (c.life >= 1) {
      c.life = 0;
      c.x = BAR_CX + (((i * 61 + Math.round(state.time * 100)) % 380) - 190);
      c.y = barYNow + ((i * 13) % 34) - 12;
    }
  }

  updateHUD();
  draw();
  if (!reducedMotion) requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
buildRubberTexture();
buildConcreteWall();
updateHUD();
resize();
if (!reducedMotion) {
  requestAnimationFrame(tick);
} else {
  draw();
}
