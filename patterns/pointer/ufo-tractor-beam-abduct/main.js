const canvas = document.getElementById('scene');
const stage = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const hudBeam = document.getElementById('hud-beam');
const hudHold = document.getElementById('hud-hold');
const hudAlt = document.getElementById('hud-alt');
const resetBtn = document.getElementById('reset-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable knobs
const followEase = 3.2;
const holdDelay = 0.42;
const liftSpeed = 124;

// Logical design coordinates (scaled cleanly to any viewport)
const W = 1280;
const H = 720;
const GROUND_Y = 588;

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const cw = Math.max(1, window.innerWidth);
  const ch = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewScale = Math.max(cw / W, ch / H);
  // Keep vertical ground framing anchored near bottom while fitting nicely
  if (cw / ch < W / H) {
    viewScale = ch / H;
  } else {
    viewScale = cw / W;
  }
  offsetX = (cw - W * viewScale) * 0.5;
  offsetY = (ch - H * viewScale) * 0.5;
}

window.addEventListener('resize', resize);
resize();

// Offscreen crescent moon sprite (zero seam against twilight sky gradient)
const moonCanvas = document.createElement('canvas');
moonCanvas.width = 96;
moonCanvas.height = 96;
{
  const mctx = moonCanvas.getContext('2d');
  mctx.fillStyle = '#edf3eb';
  mctx.beginPath();
  mctx.arc(48, 48, 30, 0, Math.PI * 2);
  mctx.fill();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(60, 40, 27, 0, Math.PI * 2);
  mctx.fill();
  mctx.globalCompositeOperation = 'source-over';
}

// Static starfield & dust motes (zero frame-loop allocations)
const stars = [];
let seed = 1957;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
for (let i = 0; i < 68; i++) {
  const sx = rand() * W;
  const sy = rand() * 365;
  // Keep top-left copy area calm and uncluttered
  if (sx < 445 && sy < 210) continue;
  stars.push({
    x: sx,
    y: sy,
    r: 0.7 + rand() * 1.4,
    phase: rand() * Math.PI * 2,
    alpha: 0.28 + rand() * 0.62,
  });
}

const motes = [];
for (let i = 0; i < 34; i++) {
  motes.push({
    u: (rand() - 0.5) * 1.65,
    v: rand(),
    speed: 0.42 + rand() * 0.55,
    size: 1.4 + rand() * 2.4,
    swirl: rand() * Math.PI * 2,
  });
}

// Saucer state
const saucer = {
  x: 682,
  y: 214,
  vx: 0,
  vy: 0,
  tx: 682,
  ty: 214,
  tilt: 0,
  bobPhase: 0,
  ringAngle: 0,
  beam: 0,
  beamTarget: 0,
  beamGroundX: 682,
  lockActive: false,
  lockId: null,
};

// Yard abductees: gnome first, then mailbox
function createProps() {
  return [
    {
      id: 'gnome',
      homeX: 642,
      homeY: GROUND_Y - 2,
      x: 642,
      y: GROUND_Y - 2,
      vy: 0,
      scale: 1,
      rot: 0,
      spin: 0,
      state: 'idle', // idle | lifting | abducted | falling
      capturedTime: 0,
    },
    {
      id: 'mailbox',
      homeX: 780,
      homeY: GROUND_Y - 2,
      x: 780,
      y: GROUND_Y - 2,
      vy: 0,
      scale: 1,
      rot: 0,
      spin: 0,
      state: 'idle',
      capturedTime: 0,
    },
  ];
}

let props = createProps();

const pointer = {
  active: false,
  x: 682,
  y: 214,
  holdTime: 0,
  lastMoveTime: 0,
};

let time = 0;
let holdCount = 0;
let lastHudBeam = '';
let lastHudHold = -1;
let lastHudAlt = -1;

function clientToWorld(cx, cy) {
  return {
    x: Math.max(140, Math.min(W - 140, (cx - offsetX) / viewScale)),
    y: Math.max(120, Math.min(480, (cy - offsetY) / viewScale)),
  };
}

function resetYard() {
  props = createProps();
  holdCount = 0;
  saucer.lockActive = false;
  saucer.lockId = null;
  saucer.beam = 0;
  saucer.beamTarget = 0;
  pointer.holdTime = 0;
}

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetYard();
});

stage.addEventListener('pointerenter', (e) => {
  const p = clientToWorld(e.clientX, e.clientY);
  pointer.active = true;
  pointer.x = p.x;
  pointer.y = p.y;
  saucer.tx = p.x;
  saucer.ty = Math.max(150, Math.min(250, p.y * 0.42 + 65));
  pointer.holdTime = 0.08;
  pointer.lastMoveTime = time;
});

stage.addEventListener('pointermove', (e) => {
  const p = clientToWorld(e.clientX, e.clientY);
  const moved = Math.hypot(p.x - pointer.x, p.y - pointer.y);
  pointer.active = true;
  pointer.x = p.x;
  pointer.y = p.y;

  if (!saucer.lockActive) {
    saucer.tx = p.x;
    saucer.ty = Math.max(148, Math.min(248, p.y * 0.38 + 75));
  } else {
    // While locked onto a target, the saucer banks gradually toward the pointer
    // while its tractor beam maintains lock until pulled too far away.
    const locked = props.find((item) => item.id === saucer.lockId);
    const maxDrift = 170;
    const desiredX = locked ? Math.max(locked.homeX - maxDrift, Math.min(locked.homeX + maxDrift, p.x)) : p.x;
    saucer.tx = desiredX;
    saucer.ty = Math.max(145, Math.min(228, p.y * 0.34 + 65));
  }

  if (moved > 18 && !saucer.lockActive) {
    pointer.holdTime = Math.max(0, pointer.holdTime - 0.08);
  }
  pointer.lastMoveTime = time;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  if (!saucer.lockActive) {
    pointer.holdTime = 0;
  }
});

// Drawing helpers
function drawSkyAndMesas() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#0f1625');
  sky.addColorStop(0.36, '#1c2b3d');
  sky.addColorStop(0.72, '#344f5f');
  sky.addColorStop(1, '#7a959d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Subtle retro halftone horizon band
  const glow = ctx.createRadialGradient(710, GROUND_Y - 24, 30, 710, GROUND_Y - 24, 620);
  glow.addColorStop(0, 'rgba(195, 224, 220, 0.28)');
  glow.addColorStop(0.5, 'rgba(128, 174, 180, 0.12)');
  glow.addColorStop(1, 'rgba(128, 174, 180, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 120, W, GROUND_Y - 120);

  // Stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = 0.72 + 0.28 * Math.sin(time * 1.4 + s.phase);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = '#eef8f8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crescent moon (top right) — crisp offscreen cutout sprite
  ctx.save();
  ctx.translate(1082, 134);
  const moonGlow = ctx.createRadialGradient(0, 0, 18, 0, 0, 64);
  moonGlow.addColorStop(0, 'rgba(232, 246, 242, 0.2)');
  moonGlow.addColorStop(0.55, 'rgba(182, 214, 216, 0.08)');
  moonGlow.addColorStop(1, 'rgba(182, 214, 216, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(moonCanvas, -48, -48);
  ctx.restore();

  // Far mesas
  ctx.fillStyle = '#253846';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y - 34);
  ctx.lineTo(110, GROUND_Y - 34);
  ctx.lineTo(155, GROUND_Y - 94);
  ctx.lineTo(310, GROUND_Y - 94);
  ctx.lineTo(352, GROUND_Y - 48);
  ctx.lineTo(525, GROUND_Y - 48);
  ctx.lineTo(568, GROUND_Y - 78);
  ctx.lineTo(690, GROUND_Y - 78);
  ctx.lineTo(745, GROUND_Y - 42);
  ctx.lineTo(930, GROUND_Y - 42);
  ctx.lineTo(975, GROUND_Y - 122);
  ctx.lineTo(1148, GROUND_Y - 122);
  ctx.lineTo(1205, GROUND_Y - 56);
  ctx.lineTo(W, GROUND_Y - 56);
  ctx.lineTo(W, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Near foothills / silhouettes
  ctx.fillStyle = '#1c2b34';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y - 22);
  ctx.quadraticCurveTo(220, GROUND_Y - 56, 460, GROUND_Y - 28);
  ctx.quadraticCurveTo(720, GROUND_Y - 8, 960, GROUND_Y - 44);
  ctx.quadraticCurveTo(1140, GROUND_Y - 68, W, GROUND_Y - 28);
  ctx.lineTo(W, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Distant atomic-age ranch house silhouette (far right)
  ctx.save();
  ctx.fillStyle = '#141e27';
  ctx.beginPath();
  ctx.moveTo(958, GROUND_Y - 38);
  ctx.lineTo(1062, GROUND_Y - 102);
  ctx.lineTo(1210, GROUND_Y - 46);
  ctx.lineTo(1210, GROUND_Y - 12);
  ctx.lineTo(968, GROUND_Y - 12);
  ctx.closePath();
  ctx.fill();
  // Warm lit picture windows
  ctx.fillStyle = 'rgba(255, 208, 128, 0.72)';
  ctx.fillRect(1020, GROUND_Y - 48, 38, 22);
  ctx.fillRect(1068, GROUND_Y - 48, 52, 22);
  ctx.fillStyle = '#141e27';
  ctx.fillRect(1093, GROUND_Y - 48, 3, 22);
  // Roof antenna
  ctx.strokeStyle = 'rgba(182, 206, 212, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1060, GROUND_Y - 102);
  ctx.lineTo(1060, GROUND_Y - 140);
  ctx.moveTo(1042, GROUND_Y - 130);
  ctx.lineTo(1078, GROUND_Y - 124);
  ctx.moveTo(1047, GROUND_Y - 118);
  ctx.lineTo(1073, GROUND_Y - 114);
  ctx.stroke();
  ctx.restore();
}

function drawYardAndFence() {
  // Retro white-chrome picket fence
  const fenceTop = GROUND_Y - 62;
  ctx.fillStyle = '#9db4ba';
  ctx.fillRect(0, fenceTop + 14, 945, 5);
  ctx.fillRect(0, fenceTop + 40, 945, 5);
  for (let x = 14; x < 940; x += 28) {
    const shade = 0.86 + 0.14 * Math.sin(x * 0.05);
    ctx.fillStyle = `rgb(${Math.round(188 * shade)}, ${Math.round(206 * shade)}, ${Math.round(210 * shade)})`;
    ctx.beginPath();
    ctx.moveTo(x, fenceTop + 6);
    ctx.lineTo(x + 7, fenceTop - 6);
    ctx.lineTo(x + 14, fenceTop + 6);
    ctx.lineTo(x + 14, GROUND_Y + 4);
    ctx.lineTo(x, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Cyan rim reflection on fence when beam is lit
  if (saucer.beam > 0.02) {
    const fg = ctx.createRadialGradient(
      saucer.beamGroundX,
      GROUND_Y - 22,
      10,
      saucer.beamGroundX,
      GROUND_Y - 22,
      175
    );
    fg.addColorStop(0, `rgba(110, 245, 232, ${0.42 * saucer.beam})`);
    fg.addColorStop(1, 'rgba(110, 245, 232, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, fenceTop - 10, 945, 76);
  }

  // Low clipped garden hedge behind gnome & mailbox for strong silhouette contrast
  ctx.fillStyle = '#182c2a';
  for (let x = 18; x < 920; x += 72) {
    ctx.beginPath();
    ctx.ellipse(x + 28, GROUND_Y - 6, 48, 28 + (x % 3) * 5, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#112221';
  ctx.beginPath();
  ctx.ellipse(642, GROUND_Y - 6, 62, 42, 0, Math.PI, 0);
  ctx.ellipse(780, GROUND_Y - 6, 64, 44, 0, Math.PI, 0);
  ctx.fill();

  // Dusk manicured lawn
  const lawn = ctx.createLinearGradient(0, GROUND_Y - 6, 0, H);
  lawn.addColorStop(0, '#2a4540');
  lawn.addColorStop(0.28, '#1d322e');
  lawn.addColorStop(1, '#101d1c');
  ctx.fillStyle = lawn;
  ctx.fillRect(0, GROUND_Y - 6, W, H - GROUND_Y + 6);

  // Subtle mowed grass stripes
  ctx.fillStyle = 'rgba(164, 214, 204, 0.035)';
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 120 - 40, GROUND_Y - 6);
    ctx.lineTo(i * 120 + 20, GROUND_Y - 6);
    ctx.lineTo(i * 120 + 95, H);
    ctx.lineTo(i * 120 - 5, H);
    ctx.closePath();
    ctx.fill();
  }

  // Concrete stepping stones curving toward mailbox
  ctx.fillStyle = '#53686f';
  const stones = [
    [604, GROUND_Y + 26, 26, 8],
    [654, GROUND_Y + 22, 24, 7],
    [714, GROUND_Y + 18, 25, 7],
    [776, GROUND_Y + 14, 28, 8],
    [846, GROUND_Y + 20, 26, 7],
  ];
  for (let i = 0; i < stones.length; i++) {
    const st = stones[i];
    ctx.beginPath();
    ctx.ellipse(st[0], st[1], st[2], st[3], 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny grass edge highlight
  ctx.strokeStyle = 'rgba(155, 205, 198, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y - 5);
  ctx.lineTo(W, GROUND_Y - 5);
  ctx.stroke();

  // Left-side subtle pine silhouette to frame scene
  ctx.fillStyle = '#122026';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 20);
  ctx.lineTo(0, 420);
  ctx.lineTo(42, 468);
  ctx.lineTo(24, 472);
  ctx.lineTo(66, 522);
  ctx.lineTo(44, 526);
  ctx.lineTo(94, GROUND_Y + 20);
  ctx.closePath();
  ctx.fill();
}

function drawGroundShadowAndPool() {
  const heightNorm = Math.max(0.2, Math.min(1, (GROUND_Y - saucer.y) / 420));
  const shadowRx = 112 * (1.12 - heightNorm * 0.22);
  const shadowRy = 18 * (1.1 - heightNorm * 0.18);

  // Soft cast shadow beneath saucer
  const shadow = ctx.createRadialGradient(
    saucer.x,
    GROUND_Y + 16,
    8,
    saucer.x,
    GROUND_Y + 16,
    shadowRx * 1.15
  );
  shadow.addColorStop(0, `rgba(6, 12, 16, ${0.68 - saucer.beam * 0.4})`);
  shadow.addColorStop(0.6, `rgba(8, 16, 20, ${0.34 - saucer.beam * 0.2})`);
  shadow.addColorStop(1, 'rgba(8, 16, 20, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(saucer.x, GROUND_Y + 16, shadowRx * 1.15, shadowRy * 1.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp silhouette core shadow when beam is off
  if (saucer.beam < 0.95) {
    ctx.globalAlpha = (1 - saucer.beam) * 0.48;
    ctx.fillStyle = '#070e12';
    ctx.beginPath();
    ctx.ellipse(saucer.x, GROUND_Y + 16, shadowRx * 0.62, shadowRy * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Luminous plasma pool when tractor beam is open
  if (saucer.beam > 0.01) {
    const poolRx = 118 * (0.4 + 0.6 * saucer.beam);
    const poolRy = 22 * (0.45 + 0.55 * saucer.beam);
    const pool = ctx.createRadialGradient(
      saucer.beamGroundX,
      GROUND_Y + 14,
      6,
      saucer.beamGroundX,
      GROUND_Y + 14,
      poolRx * 1.25
    );
    pool.addColorStop(0, `rgba(195, 255, 246, ${0.88 * saucer.beam})`);
    pool.addColorStop(0.35, `rgba(74, 240, 224, ${0.52 * saucer.beam})`);
    pool.addColorStop(0.72, `rgba(38, 178, 184, ${0.22 * saucer.beam})`);
    pool.addColorStop(1, 'rgba(38, 178, 184, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(saucer.beamGroundX, GROUND_Y + 14, poolRx * 1.25, poolRy * 1.85, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(182, 255, 246, ${0.75 * saucer.beam})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(saucer.beamGroundX, GROUND_Y + 14, poolRx * 0.85, poolRy * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTractorBeam() {
  if (saucer.beam <= 0.01) return;

  const emitterX = saucer.x - Math.sin(saucer.tilt) * 18;
  const emitterY = saucer.y + 30;
  const groundX = saucer.beamGroundX;
  const groundY = GROUND_Y + 12;

  const topHalf = 28 + 10 * saucer.beam;
  const botHalf = 108 * (0.28 + 0.72 * saucer.beam);

  ctx.save();
  // Outer graduated volumetric cone
  const coneGrad = ctx.createLinearGradient(emitterX, emitterY, groundX, groundY);
  coneGrad.addColorStop(0, `rgba(166, 255, 244, ${0.54 * saucer.beam})`);
  coneGrad.addColorStop(0.45, `rgba(76, 234, 222, ${0.28 * saucer.beam})`);
  coneGrad.addColorStop(0.88, `rgba(56, 198, 206, ${0.22 * saucer.beam})`);
  coneGrad.addColorStop(1, `rgba(128, 250, 238, ${0.42 * saucer.beam})`);

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(emitterX - topHalf, emitterY);
  ctx.lineTo(emitterX + topHalf, emitterY);
  ctx.lineTo(groundX + botHalf, groundY);
  ctx.lineTo(groundX - botHalf, groundY);
  ctx.closePath();
  ctx.fill();

  // Inner brighter core cone
  const coreGrad = ctx.createLinearGradient(emitterX, emitterY, groundX, groundY);
  coreGrad.addColorStop(0, `rgba(225, 255, 250, ${0.46 * saucer.beam})`);
  coreGrad.addColorStop(0.6, `rgba(116, 248, 236, ${0.14 * saucer.beam})`);
  coreGrad.addColorStop(1, `rgba(168, 255, 246, ${0.26 * saucer.beam})`);

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(emitterX - topHalf * 0.56, emitterY);
  ctx.lineTo(emitterX + topHalf * 0.56, emitterY);
  ctx.lineTo(groundX + botHalf * 0.62, groundY);
  ctx.lineTo(groundX - botHalf * 0.62, groundY);
  ctx.closePath();
  ctx.fill();

  // Crisp edge beams
  ctx.strokeStyle = `rgba(176, 255, 248, ${0.48 * saucer.beam})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(emitterX - topHalf, emitterY);
  ctx.lineTo(groundX - botHalf, groundY);
  ctx.moveTo(emitterX + topHalf, emitterY);
  ctx.lineTo(groundX + botHalf, groundY);
  ctx.stroke();

  // Graduated horizontal lift rings rising up the cone
  const ringCount = 9;
  for (let i = 0; i < ringCount; i++) {
    const raw = (i / ringCount - time * 0.52) % 1;
    const t = raw < 0 ? raw + 1 : raw; // 0 at top, 1 at bottom; subtracting time scrolls UP
    const rx = topHalf + (botHalf - topHalf) * t;
    const ry = 5 + 14 * t;
    const cx = emitterX + (groundX - emitterX) * t;
    const cy = emitterY + (groundY - emitterY) * t;
    const fade = Math.sin(t * Math.PI);

    ctx.strokeStyle = `rgba(210, 255, 248, ${(0.22 + 0.56 * fade) * saucer.beam})`;
    ctx.lineWidth = 1.2 + (1 - t) * 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tinted graduated step band every other ring
    if (i % 2 === 0) {
      ctx.fillStyle = `rgba(110, 246, 234, ${0.065 * fade * saucer.beam})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.96, ry * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rising starlight motes inside the beam
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const tRaw = (m.v - time * m.speed * 0.55) % 1;
    const t = tRaw < 0 ? tRaw + 1 : tRaw;
    const half = topHalf + (botHalf - topHalf) * t;
    const swirl = Math.sin(time * 3.4 + m.swirl + t * 5) * 0.85;
    const mx = emitterX + (groundX - emitterX) * t + m.u * half * 0.58 * swirl;
    const my = emitterY + (groundY - emitterY) * t;
    const alpha = Math.sin(t * Math.PI) * saucer.beam * 0.82;
    ctx.fillStyle = `rgba(220, 255, 250, ${alpha})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGnome(prop) {
  if (prop.state === 'abducted') return;

  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.rot);
  const spinScaleX = prop.state === 'lifting' ? 0.42 + 0.58 * Math.abs(Math.cos(prop.spin)) : 1;
  ctx.scale(prop.scale * spinScaleX, prop.scale);

  // Subtle levitation spiral rings while mid-spin
  if (prop.state === 'lifting' && prop.y < GROUND_Y - 26) {
    ctx.save();
    ctx.scale(1 / Math.max(0.45, spinScaleX), 1);
    ctx.strokeStyle = 'rgba(182, 255, 246, 0.68)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -18, 34, 9, -0.18 + Math.sin(time * 6) * 0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 244, 234, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, -46, 26, 7, 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Cyan backlight halo when inside beam
  if (prop.state === 'lifting' || (saucer.beam > 0.25 && Math.abs(saucer.beamGroundX - prop.x) < 105)) {
    ctx.shadowColor = 'rgba(110, 250, 238, 0.72)';
    ctx.shadowBlur = 18;
  }

  // Black boots
  ctx.fillStyle = '#181e24';
  ctx.beginPath();
  ctx.ellipse(-9, -4, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -4, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cobalt tunic body
  ctx.fillStyle = '#255e9c';
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.quadraticCurveTo(-20, -34, -10, -42);
  ctx.lineTo(10, -42);
  ctx.quadraticCurveTo(20, -34, 18, -6);
  ctx.closePath();
  ctx.fill();

  // Belt & brass buckle
  ctx.fillStyle = '#19222a';
  ctx.fillRect(-17, -21, 34, 6);
  ctx.fillStyle = '#f2c15c';
  ctx.fillRect(-5, -22, 10, 8);

  // Arms holding tiny retro lantern
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.ellipse(-18, -31, 6, 10, 0.45, 0, Math.PI * 2);
  ctx.ellipse(18, -31, 6, 10, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3b79c';
  ctx.beginPath();
  ctx.arc(-20, -23, 4.5, 0, Math.PI * 2);
  ctx.arc(20, -23, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Face & fluffy white beard
  ctx.fillStyle = '#f2b89a';
  ctx.beginPath();
  ctx.arc(0, -48, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#eef4f5';
  ctx.beginPath();
  ctx.moveTo(-15, -45);
  ctx.quadraticCurveTo(-18, -28, 0, -22);
  ctx.quadraticCurveTo(18, -28, 15, -45);
  ctx.quadraticCurveTo(0, -38, -15, -45);
  ctx.closePath();
  ctx.fill();

  // Rosy nose & bright eyes
  ctx.fillStyle = '#d96957';
  ctx.beginPath();
  ctx.arc(0, -47, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b2630';
  ctx.beginPath();
  ctx.arc(-5, -52, 1.8, 0, Math.PI * 2);
  ctx.arc(5, -52, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Iconic vermilion pointed cap
  ctx.fillStyle = '#d84534';
  ctx.beginPath();
  ctx.moveTo(-16, -54);
  ctx.quadraticCurveTo(-4, -82, 4, -92);
  ctx.quadraticCurveTo(14, -74, 16, -54);
  ctx.closePath();
  ctx.fill();
  // Cap highlight
  ctx.fillStyle = '#f0715b';
  ctx.beginPath();
  ctx.moveTo(-10, -56);
  ctx.quadraticCurveTo(-3, -76, 3, -86);
  ctx.lineTo(1, -56);
  ctx.closePath();
  ctx.fill();
  // Cream rim trim
  ctx.fillStyle = '#eff5f2';
  ctx.beginPath();
  ctx.ellipse(0, -55, 16.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMailbox(prop) {
  if (prop.state === 'abducted') return;

  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.rot);
  const spinScaleX = prop.state === 'lifting' ? 0.48 + 0.52 * Math.abs(Math.cos(prop.spin)) : 1;
  ctx.scale(prop.scale * spinScaleX, prop.scale);

  if (prop.state === 'lifting' || (saucer.beam > 0.25 && Math.abs(saucer.beamGroundX - prop.x) < 105)) {
    ctx.shadowColor = 'rgba(110, 250, 238, 0.65)';
    ctx.shadowBlur = 16;
  }

  // Painted wooden post
  ctx.fillStyle = '#c8d6d9';
  ctx.fillRect(-5.5, -56, 11, 56);
  ctx.fillStyle = '#8fa4aa';
  ctx.fillRect(1, -56, 4.5, 56);
  // Diagonal brace
  ctx.strokeStyle = '#b4c6ca';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-3, -38);
  ctx.lineTo(14, -56);
  ctx.stroke();

  // Retro chrome-blue arched mailbox body
  ctx.fillStyle = '#334d5a';
  ctx.beginPath();
  ctx.roundRect(-27, -86, 54, 34, [15, 15, 3, 3]);
  ctx.fill();

  const metal = ctx.createLinearGradient(-25, -84, 25, -54);
  metal.addColorStop(0, '#eef7f8');
  metal.addColorStop(0.32, '#a7c0cb');
  metal.addColorStop(0.7, '#4f6d7c');
  metal.addColorStop(1, '#c3d7de');
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.roundRect(-25, -84, 46, 30, [13, 13, 2, 2]);
  ctx.fill();

  // Front arch door centered cleanly inside right face
  ctx.fillStyle = '#253c48';
  ctx.beginPath();
  ctx.roundRect(10, -83, 16, 28, [8, 12, 2, 2]);
  ctx.fill();
  ctx.strokeStyle = '#e6f2f4';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Retro vermilion accent stripe
  ctx.fillStyle = '#df533f';
  ctx.fillRect(-22, -67, 29, 4);

  // Raised red signal flag mounted neatly on side flank
  ctx.strokeStyle = '#e04a36';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-4, -71);
  ctx.lineTo(-4, -99);
  ctx.stroke();
  ctx.fillStyle = '#e04a36';
  ctx.fillRect(-4, -99, 15, 9);

  ctx.restore();
}

function drawSaucer() {
  const hoverY = Math.sin(saucer.bobPhase) * 6;
  ctx.save();
  ctx.translate(saucer.x, saucer.y + hoverY);
  ctx.rotate(saucer.tilt);

  // Underside ambient glow when beam is open
  if (saucer.beam > 0.02) {
    const ug = ctx.createRadialGradient(0, 32, 8, 0, 32, 95);
    ug.addColorStop(0, `rgba(170, 255, 246, ${0.85 * saucer.beam})`);
    ug.addColorStop(0.55, `rgba(60, 224, 214, ${0.32 * saucer.beam})`);
    ug.addColorStop(1, 'rgba(60, 224, 214, 0)');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.ellipse(0, 32, 95, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ribbed emitter dish under hull
  ctx.fillStyle = '#253540';
  ctx.beginPath();
  ctx.ellipse(0, 24, 48, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = saucer.beam > 0.08 ? '#9bfef3' : '#50727c';
  ctx.beginPath();
  ctx.ellipse(0, 28, 30, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glass retro bubble dome + pilot silhouette
  const domeGrad = ctx.createRadialGradient(-16, -34, 6, 0, -24, 52);
  domeGrad.addColorStop(0, 'rgba(232, 250, 252, 0.92)');
  domeGrad.addColorStop(0.42, 'rgba(132, 198, 206, 0.56)');
  domeGrad.addColorStop(0.85, 'rgba(38, 72, 84, 0.62)');
  domeGrad.addColorStop(1, 'rgba(20, 38, 48, 0.78)');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.ellipse(0, -16, 48, 38, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Tiny occupant silhouette
  ctx.fillStyle = 'rgba(20, 34, 44, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, -28, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chrome dome collar ring
  ctx.strokeStyle = '#dfecef';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -16, 48, 9, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Specular highlight arc on glass
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-8, -19, 34, Math.PI * 1.12, Math.PI * 1.44);
  ctx.stroke();

  // Main tin-chrome saucer hull (upper deck + lower belly)
  const lowerHull = ctx.createLinearGradient(-118, 0, 118, 0);
  lowerHull.addColorStop(0, '#3e515c');
  lowerHull.addColorStop(0.22, '#9eb5be');
  lowerHull.addColorStop(0.48, '#e6f0f2');
  lowerHull.addColorStop(0.76, '#6d838e');
  lowerHull.addColorStop(1, '#2b3c46');
  ctx.fillStyle = lowerHull;
  ctx.beginPath();
  ctx.ellipse(0, 6, 118, 28, 0, 0, Math.PI);
  ctx.lineTo(-118, 6);
  ctx.closePath();
  ctx.fill();

  const upperHull = ctx.createLinearGradient(-122, -16, 122, 10);
  upperHull.addColorStop(0, '#5a7280');
  upperHull.addColorStop(0.25, '#eef6f8');
  upperHull.addColorStop(0.55, '#9cb4be');
  upperHull.addColorStop(0.84, '#4d6572');
  upperHull.addColorStop(1, '#2c3d47');
  ctx.fillStyle = upperHull;
  ctx.beginPath();
  ctx.ellipse(0, 4, 122, 24, 0, Math.PI, 0);
  ctx.ellipse(0, 4, 122, 15, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  // Brushed retro vermilion speed-stripe on hull rim
  ctx.strokeStyle = 'rgba(220, 82, 62, 0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 4, 108, 12, 0, 0.08, Math.PI - 0.08);
  ctx.stroke();

  // Crisp riveted metallic seam line
  ctx.strokeStyle = 'rgba(244, 250, 252, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 4, 121, 15, 0, 0, Math.PI);
  ctx.stroke();

  // Running beacon lamps around saucer equator
  const lampCount = 9;
  for (let i = 0; i < lampCount; i++) {
    const a = ((i / lampCount) * Math.PI * 2 + saucer.ringAngle) % (Math.PI * 2);
    if (Math.sin(a) < -0.15) continue; // front side lamps only
    const lx = Math.cos(a) * 96;
    const ly = 5 + Math.sin(a) * 14;
    const pulse = 0.65 + 0.35 * Math.sin(time * 5 + i * 1.1);
    const activeColor = saucer.beam > 0.25 ? '110, 250, 236' : i % 2 === 0 ? '255, 198, 92' : '242, 98, 76';
    ctx.fillStyle = `rgba(${activeColor}, ${pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx - 1.2, ly - 1.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny top whip antenna with glowing tip
  ctx.strokeStyle = '#d3e2e6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.lineTo(0, -76);
  ctx.stroke();
  ctx.fillStyle = saucer.beam > 0.2 ? '#78fff2' : '#f26a52';
  ctx.beginPath();
  ctx.arc(0, -78, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateHud() {
  const beamLabel = saucer.lockActive
    ? 'Locked'
    : saucer.beam > 0.15
    ? 'Active'
    : 'Standby';
  if (beamLabel !== lastHudBeam) {
    hudBeam.textContent = beamLabel;
    hudBeam.classList.toggle('lit', beamLabel !== 'Standby');
    lastHudBeam = beamLabel;
  }
  if (holdCount !== lastHudHold) {
    hudHold.textContent = `${holdCount} / 2`;
    lastHudHold = holdCount;
  }
  const altFt = Math.round((GROUND_Y - saucer.y) * 1.02);
  if (altFt !== lastHudAlt) {
    hudAlt.textContent = `${altFt} ft`;
    lastHudAlt = altFt;
  }
}

function update(dt) {
  time += dt;
  saucer.bobPhase += dt * 1.9;
  saucer.ringAngle += dt * (saucer.beam > 0.1 ? 1.8 : 0.65);

  // Smooth spring follow for heavy tin saucer
  const k = followEase;
  const ax = (saucer.tx - saucer.x) * k * k;
  const ay = (saucer.ty - saucer.y) * k * k;
  const damp = 1.65 * k;
  saucer.vx += (ax - saucer.vx * damp) * dt;
  saucer.vy += (ay - saucer.vy * damp) * dt;
  saucer.x += saucer.vx * dt;
  saucer.y += saucer.vy * dt;

  // Bank/tilt subtly with horizontal velocity
  const targetTilt = Math.max(-0.22, Math.min(0.22, saucer.vx * 0.00055));
  saucer.tilt += (targetTilt - saucer.tilt) * Math.min(1, dt * 6);

  // Hold-still detection triggers graduated tractor beam
  if (pointer.active) {
    pointer.holdTime += dt;
    if (pointer.holdTime >= holdDelay) {
      saucer.beamTarget = 1;
    }
  } else if (!saucer.lockActive) {
    saucer.beamTarget = 0;
  }

  // Ramp tractor beam swiftly open/closed
  const rampSpeed = saucer.beamTarget > saucer.beam ? 4.2 : 3.0;
  saucer.beam += (saucer.beamTarget - saucer.beam) * Math.min(1, dt * rampSpeed);
  if (Math.abs(saucer.beamTarget - saucer.beam) < 0.004) {
    saucer.beam = saucer.beamTarget;
  }

  // Choose next abductee when beam is open
  if (saucer.beam > 0.35 && !saucer.lockActive) {
    let closest = null;
    let bestDist = 170;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.state === 'abducted') continue;
      const d = Math.abs(p.x - saucer.x);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }
    if (closest) {
      saucer.lockActive = true;
      saucer.lockId = closest.id;
      closest.state = 'lifting';
    }
  }

  // Update props physics & beam lock
  let beamGroundTarget = saucer.x;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.state === 'lifting') {
      beamGroundTarget = p.x;
      // Gently pull horizontally beneath the saucer while rising steadily
      p.x += (saucer.x - p.x) * Math.min(1, dt * 2.1);
      p.y -= liftSpeed * dt;
      p.spin += dt * 7.8;
      p.rot = Math.sin(time * 5.2 + i) * 0.28 + 0.16;

      // Shrink softly as it nears the belly hatch
      const progress = Math.max(0, Math.min(1, (GROUND_Y - p.y) / (GROUND_Y - (saucer.y + 42))));
      p.scale = 1 - progress * 0.52;

      if (p.y <= saucer.y + 44) {
        p.state = 'abducted';
        p.capturedTime = time;
        holdCount += 1;
        saucer.lockActive = false;
        saucer.lockId = null;
        // Keep beam open to automatically grab next item when still hovering
      }
    } else if (p.state === 'falling') {
      p.vy += 680 * dt;
      p.y += p.vy * dt;
      p.rot += dt * 3;
      if (p.y >= p.homeY) {
        p.y = p.homeY;
        p.vy = 0;
        p.rot = 0;
        p.scale = 1;
        p.state = 'idle';
      }
    }
  }

  // Respawn yard props gently if both are abducted for endless replay
  if (holdCount === 2 && props.every((p) => p.state === 'abducted' && time - p.capturedTime > 2.8)) {
    resetYard();
  }

  saucer.beamGroundX += (beamGroundTarget - saucer.beamGroundX) * Math.min(1, dt * 7.5);
  updateHud();
}

function render() {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  ctx.clearRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawSkyAndMesas();
  drawYardAndFence();
  drawGroundShadowAndPool();
  drawTractorBeam();

  // Draw yard props
  for (let i = 0; i < props.length; i++) {
    if (props[i].id === 'mailbox') drawMailbox(props[i]);
    else drawGnome(props[i]);
  }

  drawSaucer();
  ctx.restore();
}

// Reduced-motion static hero composition
if (reducedMotion) {
  saucer.x = 642;
  saucer.y = 206;
  saucer.beam = 1;
  saucer.beamGroundX = 642;
  props[0].y = 408;
  props[0].rot = 0.22;
  props[0].scale = 0.88;
  props[0].state = 'lifting';
  hudBeam.textContent = 'Locked';
  hudBeam.classList.add('lit');
  render();
  window.addEventListener('resize', render);
} else {
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
}
