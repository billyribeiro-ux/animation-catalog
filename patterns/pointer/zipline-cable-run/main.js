import gsap from 'gsap';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const launchBtn = document.getElementById('launchBtn');
const ctaText = document.getElementById('ctaText');
const valState = document.getElementById('valState');
const valSpeed = document.getElementById('valSpeed');
const valSag = document.getElementById('valSag');
const valPos = document.getElementById('valPos');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DESIGN_W = 1280;
const DESIGN_H = 720;

// Anchor geometry in logical 1280x720 coordinates
const ANCHOR_A = { x: 168, y: 204 };
const ANCHOR_B = { x: 1112, y: 368 };
const BUMPER_U = 0.945;

// Tunable constants mirrored in pattern.json
const BASE_SAG_PX = 42;
const LOAD_SAG_PX = 104;
const RUN_DURATION = 1.88; // seconds to bumper impact

const state = {
  phase: 'clipped', // 'clipped' | 'gliding' | 'impact'
  u: 0.032,         // normalized trolley position along span [0..1]
  speed: 0,         // normalized units/sec
  sagLoad: 0.35,    // load factor dipping the cable directly beneath rider
  springComp: 0,    // bumper compression [0..1]
  swingAngle: 0.05, // rider pendulum angle (radians)
  swingVel: 0,
  cableVib: 0,      // post-impact vertical vibration amplitude
  cablePhase: 0,
  impactAge: -1,    // seconds since bumper hit
  wheelAngle: 0,
  windAlpha: 0,
  cameraShift: 0,   // subtle parallax shift tracking rider
  time: 0,
};

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;
let width = DESIGN_W;
let height = DESIGN_H;
let dpr = 1;

// Pre-baked spark particles (no runtime allocation in render loop)
const SPARK_COUNT = 22;
const sparks = Array.from({ length: SPARK_COUNT }, (_, i) => ({
  angle: (i / SPARK_COUNT) * Math.PI * 1.45 - Math.PI * 1.15,
  speed: 95 + (i % 5) * 48,
  size: 2.2 + (i % 3) * 1.1,
  life: 0.45 + (i % 4) * 0.16,
  x: 0,
  y: 0,
  alpha: 0,
}));

// Pre-baked distant pine silhouettes for performance
function buildRidgeTrees(xStart, xEnd, count, heightFn, seed) {
  const trees = [];
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = xStart + (xEnd - xStart) * t + (rand() - 0.5) * 10;
    const h = 14 + rand() * 22;
    const w = 5 + rand() * 5.5;
    trees.push({ x, baseY: heightFn(x), h, w });
  }
  return trees;
}

const ridgeNearY = (x) => {
  const n = x / DESIGN_W;
  const leftSlope = Math.max(0, 1 - n / 0.36);
  const rightSlope = Math.max(0, (n - 0.62) / 0.38);
  return 656 - Math.pow(leftSlope, 1.55) * 320 - Math.pow(rightSlope, 1.5) * 208 + Math.sin(n * 19) * 8;
};

const ridgeMidY = (x) => {
  const n = x / DESIGN_W;
  const valley = Math.sin(n * Math.PI);
  return 472 + valley * 116 - Math.cos(n * 9.5) * 22 + Math.sin(n * 21) * 7;
};

const midTrees = buildRidgeTrees(-20, 1300, 68, ridgeMidY, 42);
const nearTreesLeft = buildRidgeTrees(0, 385, 28, ridgeNearY, 99);
const nearTreesRight = buildRidgeTrees(840, 1280, 28, ridgeNearY, 137);

// Clouds (fixed coordinates with slow drift, kept left/clear of top-right headline)
const clouds = [
  { x: 250, y: 112, w: 210, h: 28, a: 0.56 },
  { x: 525, y: 82, w: 255, h: 34, a: 0.42 },
  { x: 648, y: 162, w: 175, h: 22, a: 0.34 },
];

// Scarf trail nodes
const SCARF_LEN = 7;
const scarfPts = Array.from({ length: SCARF_LEN }, () => ({ x: 0, y: 0 }));

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  viewScale = Math.max(width / DESIGN_W, height / DESIGN_H);
  // Keep vertical and horizontal span safe on narrow aspect ratios
  const containScale = Math.min(width / DESIGN_W, height / DESIGN_H);
  viewScale = containScale < 0.85 ? containScale : Math.max(containScale, Math.min(width / DESIGN_W, height / DESIGN_H));
  offsetX = (width - DESIGN_W * viewScale) * 0.5;
  offsetY = (height - DESIGN_H * viewScale) * 0.5;
  draw();
}

// Compute cable Y at parameter t [0..1] given trolley position u and sag load
function cablePoint(t, u, sagLoad, vib) {
  const x = ANCHOR_A.x + (ANCHOR_B.x - ANCHOR_A.x) * t;
  const lineY = ANCHOR_A.y + (ANCHOR_B.y - ANCHOR_A.y) * t;
  // Unloaded catenary sag
  const baseSag = 4 * t * (1 - t) * BASE_SAG_PX;
  // Point-load deflection (triangular elastic envelope smoothed near trolley)
  const wAtT = t <= u ? t / Math.max(u, 0.001) : (1 - t) / Math.max(1 - u, 0.001);
  const pointSag = 4 * u * (1 - u) * LOAD_SAG_PX * sagLoad * Math.pow(Math.max(0, wAtT), 1.15);
  // Transverse whip/ring vibration after bumper hit
  const wave = vib * Math.sin(t * Math.PI) * Math.sin(state.cablePhase + t * Math.PI * 2.2);
  return { x, y: lineY + baseSag + pointSag + wave };
}

function cableSlope(u, sagLoad, vib) {
  const e = 0.008;
  const p0 = cablePoint(Math.max(0, u - e), u, sagLoad, vib);
  const p1 = cablePoint(Math.min(1, u + e), u, sagLoad, vib);
  return Math.atan2(p1.y - p0.y, p1.x - p0.x);
}

let activeTween = null;

function setHUD() {
  const posPct = Math.round(gsap.utils.clamp(0, 100, ((state.u - 0.056) / (BUMPER_U - 0.056)) * 100));
  const kmh = Math.round(gsap.utils.clamp(0, 62, state.speed * 112));
  const sagM = (8.2 + 4 * state.u * (1 - state.u) * 8.6 * state.sagLoad).toFixed(1);

  valSpeed.textContent = `${kmh} km/h`;
  valSag.textContent = `${sagM} m`;
  valPos.textContent = `${posPct}%`;

  if (state.phase === 'clipped') {
    valState.textContent = 'CLIPPED';
    ctaText.textContent = 'Click to Launch';
  } else if (state.phase === 'gliding') {
    valState.textContent = 'GLIDING';
    ctaText.textContent = 'In Flight';
  } else {
    valState.textContent = 'CLANG!';
    ctaText.textContent = 'Relaunch Run';
  }
}

function resetToClipped() {
  if (activeTween) activeTween.kill();
  state.phase = 'clipped';
  state.u = 0.056;
  state.speed = 0;
  state.sagLoad = 0.35;
  state.springComp = 0;
  state.swingAngle = 0.03;
  state.swingVel = 0;
  state.cableVib = 0;
  state.impactAge = -1;
  state.windAlpha = 0;
  state.cameraShift = 0;
  setHUD();
}

function triggerLaunch() {
  if (activeTween) activeTween.kill();

  // If already at bumper, clicking again resets to start and launches cleanly
  if (reducedMotion) {
    if (state.phase === 'clipped') {
      state.phase = 'gliding';
      state.u = 0.52;
      state.speed = 0.42;
      state.sagLoad = 1.0;
      state.swingAngle = -0.34;
      state.windAlpha = 0.85;
      state.impactAge = -1;
    } else if (state.phase === 'gliding') {
      state.phase = 'impact';
      state.u = BUMPER_U;
      state.speed = 0;
      state.sagLoad = 0.55;
      state.springComp = 0.9;
      state.swingAngle = 0.58;
      state.impactAge = 0.14;
      state.windAlpha = 0;
    } else {
      resetToClipped();
    }
    setHUD();
    draw();
    return;
  }

  // Smooth deterministic choreography tuned so preview-1 (~1.1s) is dead-center mid-valley
  // and preview-2 (~2.2s) is right at the coiled bumper impact clang!
  resetToClipped();
  state.phase = 'gliding';
  setHUD();

  const runData = { t: 0 };
  activeTween = gsap.timeline();

  // Phase 1: Accelerate into valley dip and surge across mid-span (0 -> 1.88s)
  activeTween.to(runData, {
    t: 1,
    duration: RUN_DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      const prevU = state.u;
      // Custom velocity profile: hits right around 50-54% mid-valley at ~1.1s, bumper clang at ~1.9s
      const eased = 0.056 + (BUMPER_U - 0.056) * Math.pow(runData.t, 1.32);
      state.u = Math.min(BUMPER_U, eased);
      state.speed = Math.max(0, (state.u - prevU) * 60);
      // Load dips deeper in middle of span
      state.sagLoad = 0.35 + Math.sin(runData.t * Math.PI) * 0.72 + runData.t * 0.1;
      state.windAlpha = Math.sin(runData.t * Math.PI) * 0.95;
      state.wheelAngle += (state.u - prevU) * 72;
      state.cameraShift = (state.u - 0.5) * 28;
      // Rider leans back hard in acceleration / trails behind pulley at speed
      const targetSwing = -0.18 - state.speed * 0.78 - Math.sin(runData.t * Math.PI * 1.4) * 0.12;
      state.swingAngle += (targetSwing - state.swingAngle) * 0.16;
      setHUD();
    },
    onComplete() {
      // Phase 2: BUMPER CLANG!
      state.phase = 'impact';
      state.u = BUMPER_U;
      state.speed = 0;
      state.impactAge = 0;
      state.cableVib = 15;
      state.springComp = 1;
      state.swingAngle = 0.68; // legs whip forward violently!
      state.windAlpha = 0.15;
      setHUD();
    },
  });

  // Impact spring compression + rebound ring-out
  activeTween.to(
    state,
    {
      springComp: 0.38,
      duration: 0.28,
      ease: 'elastic.out(1.2, 0.36)',
    },
    RUN_DURATION
  );
  activeTween.to(
    state,
    {
      swingAngle: 0.42,
      duration: 0.38,
      ease: 'power2.out',
    },
    RUN_DURATION
  );
  activeTween.to(
    state,
    {
      swingAngle: -0.14,
      duration: 0.7,
      ease: 'sine.inOut',
    },
    RUN_DURATION + 0.38
  );
  activeTween.to(
    state,
    {
      swingAngle: 0.08,
      duration: 0.85,
      ease: 'sine.inOut',
    },
    RUN_DURATION + 1.08
  );
}

// Click stage or button to launch / relaunch
stage.addEventListener('click', (e) => {
  if (e.target.closest('#launchBtn')) return;
  triggerLaunch();
});
launchBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  triggerLaunch();
});

// --- Drawing Helpers ---

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, DESIGN_H * 0.78);
  sky.addColorStop(0, '#adc2d4');
  sky.addColorStop(0.38, '#dae2e6');
  sky.addColorStop(0.72, '#f1e7d5');
  sky.addColorStop(1, '#e8cfa9');
  ctx.fillStyle = sky;
  ctx.fillRect(-120, -120, DESIGN_W + 240, DESIGN_H + 240);

  // Low golden alpine sun glow in far valley gap (left-center horizon)
  const sunX = 560 - state.cameraShift * 0.12;
  const sunY = 392;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 340);
  sunGlow.addColorStop(0, 'rgba(255, 246, 222, 0.88)');
  sunGlow.addColorStop(0.28, 'rgba(250, 214, 158, 0.44)');
  sunGlow.addColorStop(1, 'rgba(250, 214, 158, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 360, sunY - 360, 720, 720);

  // Subtle sunlit clouds
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const cx = c.x - state.cameraShift * 0.08 + Math.sin(state.time * 0.12 + i) * 6;
    ctx.fillStyle = `rgba(255, 250, 240, ${c.a})`;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w * 0.5, c.h * 0.45, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - c.w * 0.26, c.y + 6, c.w * 0.28, c.h * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + c.w * 0.25, c.y + 5, c.w * 0.3, c.h * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountainRange(pts, fillStyle, parallax, highlightColor) {
  const shift = -state.cameraShift * parallax;
  ctx.save();
  ctx.translate(shift, 0);
  ctx.beginPath();
  ctx.moveTo(pts[0][0] - 120, DESIGN_H + 120);
  for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineTo(pts[pts.length - 1][0] + 120, DESIGN_H + 120);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (highlightColor) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawValley() {
  // Far snow-dusted peaks
  const farPeaks = [
    [-80, 415], [70, 315], [190, 368], [320, 272], [445, 355],
    [545, 305], [648, 378], [755, 290], [875, 344], [998, 286],
    [1135, 360], [1340, 298],
  ];
  const farGrad = ctx.createLinearGradient(0, 270, 0, 560);
  farGrad.addColorStop(0, '#96aebf');
  farGrad.addColorStop(1, '#c5cfd3');
  drawMountainRange(farPeaks, farGrad, 0.14, 'rgba(255, 249, 236, 0.45)');

  // Mid-distance slate ridge
  const midPeaks = [
    [-90, 430], [95, 356], [235, 422], [380, 495], [520, 535],
    [650, 558], [780, 505], [910, 426], [1060, 386], [1220, 410], [1350, 382],
  ];
  const midGrad = ctx.createLinearGradient(0, 350, 0, 620);
  midGrad.addColorStop(0, '#627c87');
  midGrad.addColorStop(0.65, '#465f68');
  midGrad.addColorStop(1, '#2b4047');
  drawMountainRange(midPeaks, midGrad, 0.28, 'rgba(239, 224, 198, 0.28)');

  // Mist band settling inside the valley bowl
  const mist = ctx.createLinearGradient(0, 470, 0, 610);
  mist.addColorStop(0, 'rgba(238, 228, 208, 0)');
  mist.addColorStop(0.5, 'rgba(235, 228, 214, 0.34)');
  mist.addColorStop(1, 'rgba(235, 228, 214, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(-60, 468, DESIGN_W + 120, 145);

  // Mid forest ridge with pine silhouettes
  ctx.save();
  ctx.translate(-state.cameraShift * 0.46, 0);
  ctx.beginPath();
  ctx.moveTo(-120, DESIGN_H + 100);
  for (let x = -40; x <= 1320; x += 24) ctx.lineTo(x, ridgeMidY(x));
  ctx.lineTo(1400, DESIGN_H + 100);
  ctx.closePath();
  const forestMid = ctx.createLinearGradient(0, 440, 0, 720);
  forestMid.addColorStop(0, '#334c4c');
  forestMid.addColorStop(1, '#1c2d30');
  ctx.fillStyle = forestMid;
  ctx.fill();

  // Pine silhouettes along mid ridge
  ctx.fillStyle = '#25393a';
  for (let i = 0; i < midTrees.length; i++) {
    const tr = midTrees[i];
    ctx.beginPath();
    ctx.moveTo(tr.x, tr.baseY - tr.h);
    ctx.lineTo(tr.x - tr.w, tr.baseY + 4);
    ctx.lineTo(tr.x + tr.w, tr.baseY + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Winding distant river glint deep in the chasm
  ctx.save();
  ctx.translate(-state.cameraShift * 0.52, 0);
  ctx.beginPath();
  ctx.moveTo(575, 595);
  ctx.bezierCurveTo(645, 618, 520, 646, 610, 690);
  ctx.bezierCurveTo(655, 708, 700, 718, 735, 740);
  ctx.strokeStyle = 'rgba(218, 232, 236, 0.32)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 240, 224, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Foreground cliffs left & right framing the valley drop
  ctx.save();
  ctx.translate(-state.cameraShift * 0.72, 0);
  ctx.beginPath();
  ctx.moveTo(-120, DESIGN_H + 120);
  for (let x = -40; x <= 1320; x += 20) ctx.lineTo(x, ridgeNearY(x));
  ctx.lineTo(1400, DESIGN_H + 120);
  ctx.closePath();
  const nearGrad = ctx.createLinearGradient(0, 320, 0, 720);
  nearGrad.addColorStop(0, '#1e3032');
  nearGrad.addColorStop(0.55, '#132023');
  nearGrad.addColorStop(1, '#0b1417');
  ctx.fillStyle = nearGrad;
  ctx.fill();

  // Crisp rocky cliff ledges on both shoulders
  ctx.fillStyle = '#0e191c';
  const drawTrees = (arr) => {
    for (let i = 0; i < arr.length; i++) {
      const tr = arr[i];
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.baseY - tr.h * 1.15);
      ctx.lineTo(tr.x - tr.w * 1.15, tr.baseY + 6);
      ctx.lineTo(tr.x + tr.w * 1.15, tr.baseY + 6);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawTrees(nearTreesLeft);
  drawTrees(nearTreesRight);
  ctx.restore();

  // Atmospheric distance depth markers (subtle elevation ticks in valley)
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 32, 39, 0.14)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(640, 290);
  ctx.lineTo(640, 622);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(244, 240, 230, 0.56)';
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('185M DROP', 640, 636);
  ctx.restore();
}

function drawTowers() {
  // --- Left Launch Tower ---
  const lx = ANCHOR_A.x;
  const ly = ANCHOR_A.y;
  ctx.save();
  // Main steel/timber frame reaching into the cliff
  ctx.fillStyle = '#2d231c';
  ctx.fillRect(lx - 86, ly + 102, 130, 14); // timber platform deck
  // Deck support posts
  ctx.fillStyle = '#201812';
  ctx.fillRect(lx - 78, ly + 116, 12, 175);
  ctx.fillRect(lx - 14, ly + 116, 12, 195);
  ctx.fillRect(lx + 26, ly + 116, 12, 235);
  // Cross braces
  ctx.strokeStyle = '#382c22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lx - 72, ly + 122);
  ctx.lineTo(lx - 8, ly + 225);
  ctx.moveTo(lx - 8, ly + 122);
  ctx.lineTo(lx + 32, ly + 245);
  ctx.stroke();
  // Guard rail
  ctx.strokeStyle = '#4e3f32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx - 84, ly + 62);
  ctx.lineTo(lx + 38, ly + 62);
  ctx.moveTo(lx - 84, ly + 62);
  ctx.lineTo(lx - 84, ly + 102);
  ctx.moveTo(lx - 24, ly + 62);
  ctx.lineTo(lx - 24, ly + 102);
  ctx.moveTo(lx + 38, ly + 62);
  ctx.lineTo(lx + 38, ly + 102);
  ctx.stroke();

  // Steel A-frame cable gantry tower
  ctx.strokeStyle = '#1f292e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(lx - 42, ly + 104);
  ctx.lineTo(lx - 2, ly - 10);
  ctx.lineTo(lx + 16, ly + 104);
  ctx.stroke();
  ctx.strokeStyle = '#38484f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx - 26, ly + 50);
  ctx.lineTo(lx + 9, ly + 50);
  ctx.stroke();

  // Anchor block & beacon
  ctx.fillStyle = '#d94a18';
  ctx.beginPath();
  ctx.arc(lx, ly, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11181c';
  ctx.beginPath();
  ctx.arc(lx, ly, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Right Catch Tower & Coiled Bumper ---
  const rx = ANCHOR_B.x;
  const ry = ANCHOR_B.y;
  ctx.save();
  // Landing timber deck
  ctx.fillStyle = '#261e18';
  ctx.fillRect(rx - 44, ry + 106, 128, 13);
  ctx.fillStyle = '#18120e';
  ctx.fillRect(rx - 32, ry + 119, 12, 165);
  ctx.fillRect(rx + 28, ry + 119, 12, 155);
  ctx.fillRect(rx + 68, ry + 119, 12, 145);

  // Steel gantry A-frame
  ctx.strokeStyle = '#1c262b';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(rx - 12, ry + 108);
  ctx.lineTo(rx + 4, ry - 14);
  ctx.lineTo(rx + 44, ry + 108);
  ctx.stroke();

  // Hazard yellow-black catch bumper beam
  const springStart = cablePoint(1, state.u, state.sagLoad, state.cableVib);
  const bumpAngle = Math.atan2(ANCHOR_B.y - ANCHOR_A.y, ANCHOR_B.x - ANCHOR_A.x);
  const maxSpringLen = 46;
  const curSpringLen = maxSpringLen * (1 - state.springComp * 0.52);

  ctx.save();
  ctx.translate(springStart.x, springStart.y);
  ctx.rotate(bumpAngle);

  // Heavy anchor collar
  ctx.fillStyle = '#1f292e';
  ctx.fillRect(-10, -14, 16, 28);

  // Coiled steel spring rings
  ctx.strokeStyle = state.phase === 'impact' ? '#ffd38a' : '#b7c2c7';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  const coils = 5;
  for (let i = 0; i <= coils * 2; i++) {
    const t = i / (coils * 2);
    const sx = -10 - t * curSpringLen;
    const sy = i % 2 === 0 ? -9 : 9;
    if (i === 0) ctx.moveTo(sx, 0);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Thick rubber & crimson stop pad
  ctx.fillStyle = '#171c20';
  ctx.fillRect(-10 - curSpringLen - 12, -16, 12, 32);
  ctx.fillStyle = '#e04c1c';
  ctx.fillRect(-10 - curSpringLen - 15, -15, 5, 30);

  ctx.restore();

  // Small anchor cap
  ctx.fillStyle = '#334147';
  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCable() {
  const segs = 68;
  // Unloaded dashed reference ghost arc (shows how deeply the rider sags the line!)
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const p = cablePoint(i / segs, state.u, 0, 0);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Secondary safety cable slightly above
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const p = cablePoint(i / segs, state.u, state.sagLoad * 0.92, state.cableVib * 0.65);
    if (i === 0) ctx.moveTo(p.x, p.y - 6.5);
    else ctx.lineTo(p.x, p.y - 6.5);
  }
  ctx.strokeStyle = 'rgba(32, 42, 48, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Main braided steel cable (dark body + crisp specular sky highlight)
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const p = cablePoint(i / segs, state.u, state.sagLoad, state.cableVib);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = '#141c20';
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const p = cablePoint(i / segs, state.u, state.sagLoad, state.cableVib);
    if (i === 0) ctx.moveTo(p.x, p.y - 1.1);
    else ctx.lineTo(p.x, p.y - 1.1);
  }
  ctx.strokeStyle = 'rgba(244, 240, 232, 0.62)';
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();
}

function drawWindStreaks(riderX, riderY) {
  if (state.windAlpha <= 0.04) return;
  ctx.save();
  ctx.globalAlpha = state.windAlpha * 0.68;
  ctx.strokeStyle = '#fff9ef';
  ctx.lineCap = 'round';
  const lines = [
    { ox: -52, oy: -28, len: 68, w: 2.0 },
    { ox: -78, oy: -4, len: 92, w: 1.5 },
    { ox: -44, oy: 26, len: 58, w: 1.6 },
    { ox: -86, oy: 44, len: 74, w: 1.2 },
    { ox: -102, oy: 74, len: 54, w: 1.1 },
  ];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const jitter = Math.sin(state.time * 18 + i * 2.1) * 5;
    ctx.lineWidth = l.w;
    ctx.beginPath();
    ctx.moveTo(riderX + l.ox + jitter, riderY + l.oy - l.len * 0.14);
    ctx.lineTo(riderX + l.ox - l.len + jitter, riderY + l.oy - l.len * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawImpactClang(cx, cy) {
  if (state.impactAge < 0 || state.impactAge > 1.8) return;
  const age = state.impactAge;

  // Expanding metallic shockwave rings
  for (let r = 0; r < 3; r++) {
    const localAge = age - r * 0.085;
    if (localAge <= 0) continue;
    const p = Math.min(1, localAge / 0.85);
    const radius = 16 + p * (88 + r * 26);
    const alpha = (1 - p) * (0.85 - r * 0.18);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = r === 0 ? `rgba(255, 110, 42, ${alpha})` : `rgba(255, 245, 224, ${alpha})`;
    ctx.lineWidth = (1 - p) * 5.2 + 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Brass/white impact sparks
  ctx.save();
  for (let i = 0; i < SPARK_COUNT; i++) {
    const sp = sparks[i];
    const p = age / sp.life;
    if (p >= 1) continue;
    const dist = sp.speed * age * (1 - p * 0.35);
    const sx = cx + Math.cos(sp.angle) * dist;
    const sy = cy + Math.sin(sp.angle) * dist + age * age * 190;
    const tail = Math.max(4, (1 - p) * 18);
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 232, 168, ${1 - p})` : `rgba(255, 112, 48, ${1 - p})`;
    ctx.lineWidth = sp.size * (1 - p * 0.45);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(sp.angle) * tail, sy - Math.sin(sp.angle) * tail);
    ctx.stroke();
  }
  ctx.restore();

  // Sharp editorial "CLANG!" callout burst hovering neatly above bumper
  const badgeAlpha = Math.max(0, 1 - Math.max(0, age - 0.32) / 1.15);
  if (badgeAlpha > 0.02) {
    const pop = Math.min(1, age * 8);
    const scale = 0.72 + pop * 0.28 + Math.sin(age * 28) * 0.02 * badgeAlpha;
    ctx.save();
    ctx.translate(cx - 56, cy - 58);
    ctx.rotate(-0.08);
    ctx.scale(scale, scale);
    ctx.globalAlpha = badgeAlpha;
    ctx.fillStyle = '#e04c1c';
    ctx.beginPath();
    ctx.roundRect(-48, -16, 96, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#fffaf3';
    ctx.font = '800 13px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CLANG!', 0, -0.5);
    ctx.restore();
  }
}

function drawTrolleyAndRider() {
  const pos = cablePoint(state.u, state.u, state.sagLoad, state.cableVib);
  const slope = cableSlope(state.u, state.sagLoad, state.cableVib);

  // Wind streaks behind rider while gliding
  drawWindStreaks(pos.x, pos.y + 42);

  // --- Dual-sheave steel pulley trolley riding the cable ---
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(slope);

  // Twin steel sheaves
  const drawWheel = (wx) => {
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath();
    ctx.arc(wx, -8, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#182126';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Spinning spoke line
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(state.wheelAngle) * 6, -8 + Math.sin(state.wheelAngle) * 6);
    ctx.lineTo(wx - Math.cos(state.wheelAngle) * 6, -8 - Math.sin(state.wheelAngle) * 6);
    ctx.stroke();
    ctx.fillStyle = '#e04c1c';
    ctx.beginPath();
    ctx.arc(wx, -8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawWheel(-14);
  drawWheel(14);

  // Anodized carriage body
  ctx.fillStyle = '#202b30';
  ctx.beginPath();
  ctx.roundRect(-24, -12, 48, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#e8531d';
  ctx.beginPath();
  ctx.roundRect(-18, -5, 36, 7, 3);
  ctx.fill();

  // Horizontal handle bar grip
  ctx.strokeStyle = '#11171a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-26, 20);
  ctx.lineTo(26, 20);
  ctx.moveTo(0, 12);
  ctx.lineTo(0, 20);
  ctx.stroke();
  ctx.restore();

  // --- Articulated dangling rider hanging from carabiner ---
  ctx.save();
  ctx.translate(pos.x, pos.y + 18);
  ctx.rotate(state.swingAngle);

  // Red locking carabiner & webbing tether
  ctx.strokeStyle = '#161b1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.strokeStyle = '#e8481d';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-5, -2, 10, 14, 5);
  ctx.stroke();

  // Flowing scarf ribbon fluttering horizontally behind collar in slipstream (counter-rotated!)
  ctx.save();
  ctx.translate(-2, 34);
  ctx.rotate(-state.swingAngle * 0.88);
  const scarfWave = state.speed > 0.04 ? 1 : 0.25;
  for (let i = 0; i < SCARF_LEN; i++) {
    const sx = -4 - i * (7.5 + state.speed * 7.5);
    const sy = Math.sin(state.time * 16 + i * 0.95) * (2.2 + scarfWave * 3.8) - i * (1.1 + state.speed * 1.4);
    scarfPts[i].x = sx;
    scarfPts[i].y = sy;
  }
  ctx.strokeStyle = '#ffd15c';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < SCARF_LEN - 1; i++) {
    ctx.lineWidth = Math.max(1.8, 5.6 - i * 0.65);
    ctx.beginPath();
    ctx.moveTo(i === 0 ? 0 : scarfPts[i - 1].x, i === 0 ? 0 : scarfPts[i - 1].y);
    ctx.lineTo(scarfPts[i].x, scarfPts[i].y);
    ctx.stroke();
  }
  ctx.restore();

  // Backpack
  ctx.fillStyle = '#1c3342';
  ctx.beginPath();
  ctx.roundRect(-24, 34, 16, 30, 5);
  ctx.fill();

  // Articulated legs (separate knee angle gives authentic dangling look!)
  const legSpread = state.phase === 'impact' ? 0.55 : state.phase === 'gliding' ? 0.26 : 0.08;
  const kneeBend = state.phase === 'impact' ? 0.45 : state.phase === 'gliding' ? 0.55 : 0.14;

  const drawLeg = (hipX, angleOff, bend, shade) => {
    ctx.save();
    ctx.translate(hipX, 62);
    ctx.rotate(angleOff);
    // Thigh
    ctx.strokeStyle = shade;
    ctx.lineWidth = 11.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-2, 26);
    ctx.stroke();
    // Shin bending back naturally
    ctx.translate(-2, 26);
    ctx.rotate(bend);
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-2, 25);
    ctx.stroke();
    // Trail boot
    ctx.fillStyle = '#e8e2d5';
    ctx.beginPath();
    ctx.roundRect(-5, 21, 17, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#181c1f';
    ctx.fillRect(-5, 27, 17, 4);
    ctx.restore();
  };
  drawLeg(-5, -legSpread * 0.6, kneeBend * 1.15, '#192228'); // back leg
  drawLeg(5, legSpread * 0.45, kneeBend * 0.72, '#273640');  // front leg

  // Signal-orange shell jacket torso
  ctx.fillStyle = '#e8501a';
  ctx.beginPath();
  ctx.roundRect(-12, 30, 26, 36, 9);
  ctx.fill();
  // Harness waist & leg straps
  ctx.strokeStyle = '#171d21';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-12, 57);
  ctx.lineTo(14, 57);
  ctx.moveTo(0, 26);
  ctx.lineTo(0, 57);
  ctx.stroke();

  // Raised arms gripping the T-bar overhead
  ctx.strokeStyle = '#e8501a';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 35);
  ctx.lineTo(-14, 16);
  ctx.lineTo(-10, 4);
  ctx.moveTo(10, 35);
  ctx.lineTo(16, 16);
  ctx.lineTo(10, 4);
  ctx.stroke();
  // Gloves
  ctx.fillStyle = '#1d2428';
  ctx.beginPath();
  ctx.arc(-10, 3, 4.5, 0, Math.PI * 2);
  ctx.arc(10, 3, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Helmet & dark visor
  ctx.fillStyle = '#f5f1e8';
  ctx.beginPath();
  ctx.arc(2, 22, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b262c';
  ctx.beginPath();
  ctx.roundRect(4, 17, 10, 7, 3);
  ctx.fill();
  // Helmet stripe
  ctx.strokeStyle = '#e8501a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(2, 22, 10.2, Math.PI * 1.1, Math.PI * 1.72);
  ctx.stroke();

  ctx.restore();

  // Bumper impact shockwave & sparks centered squarely on the coiled steel bumper pad
  if (state.phase === 'impact') {
    const bumpPt = cablePoint(BUMPER_U + 0.025, state.u, state.sagLoad, state.cableVib);
    drawImpactClang(bumpPt.x + 18, bumpPt.y - 2);
  }
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#d8e2e8';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawSky();
  drawValley();
  drawTowers();
  drawCable();
  drawTrolleyAndRider();

  ctx.restore();
}

let lastNow = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time += dt;

  // Ambient gentle breathing sway while clipped on platform
  if (state.phase === 'clipped' && !reducedMotion) {
    state.swingAngle = 0.03 + Math.sin(state.time * 1.6) * 0.028;
    state.cablePhase += dt * 4;
  }

  // Post-impact ring vibration & spark aging
  if (state.phase === 'impact' && state.impactAge >= 0) {
    state.impactAge += dt;
    state.cablePhase += dt * 36;
    state.cableVib *= Math.pow(0.18, dt);
    if (state.cableVib < 0.08) state.cableVib = 0;
  }

  draw();
  if (!reducedMotion) requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
resetToClipped();
resize();
if (!reducedMotion) {
  requestAnimationFrame(tick);
} else {
  draw();
}
