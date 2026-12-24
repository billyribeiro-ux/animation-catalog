/**
 * Tactics Board Play Boil.
 *
 * Clicking "Run play" sends five red magnet chips gliding along cubic Bezier routes while
 * chalk-white dashed arrows draw behind them with a crisp two-frame marker boil. Once the
 * shape seats, a hand-drawn chalk ring circles the goal chip (#9) at the near post.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PLAY_DURATION = 1.62; // seconds for all five magnet chips to complete their runs
const BOIL_MS = 135; // milliseconds per two-frame chalk wobble toggle
const BOIL_AMPLITUDE = 2.4; // px perpendicular hand-drawn wobble on chalk strokes
const CIRCLE_START = 1.42; // seconds when the chalk ring begins circling the goal chip
const CIRCLE_DURATION = 0.34; // seconds to draw the goal-chip circle
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const runBtn = document.querySelector('[data-run-btn]');
const btnText = document.querySelector('[data-btn-text]');
const phaseReadout = document.querySelector('[data-phase]');
const footerNote = document.querySelector('[data-footer-note]');
const chipEls = [...document.querySelectorAll('[data-chip]')];

// Normalized (0..1) cubic Bezier routes on the horizontal attacking pitch (goal on the right).
// Index 1 (#9, ST) is the goal chip circled at completion.
const ROUTES = [
  {
    // #11 LW: wide overlap then cutback toward the byline
    p0: [0.22, 0.2],
    p1: [0.46, 0.08],
    p2: [0.68, 0.14],
    p3: [0.83, 0.27],
    delay: 0.0,
  },
  {
    // #9 ST (goal chip): checks away then darts to the near post
    p0: [0.34, 0.45],
    p1: [0.48, 0.54],
    p2: [0.66, 0.39],
    p3: [0.82, 0.47],
    delay: 0.04,
    isGoal: true,
  },
  {
    // #10 AM: pocket drift into the penalty spot cutback lane
    p0: [0.24, 0.56],
    p1: [0.42, 0.52],
    p2: [0.56, 0.62],
    p3: [0.71, 0.58],
    delay: 0.08,
  },
  {
    // #8 CM: late arrival at the edge of the D-arc
    p0: [0.15, 0.68],
    p1: [0.3, 0.72],
    p2: [0.46, 0.66],
    p3: [0.58, 0.67],
    delay: 0.1,
  },
  {
    // #7 RW: diagonal back-post run
    p0: [0.26, 0.84],
    p1: [0.48, 0.86],
    p2: [0.67, 0.78],
    p3: [0.8, 0.69],
    delay: 0.05,
  },
];

// Defensive back four chalk "X" markers
const DEFENDERS = [
  [0.64, 0.26],
  [0.68, 0.44],
  [0.67, 0.62],
  [0.62, 0.79],
];

// Deterministic two-frame wobble offsets so the boil reads as crisp hand-drawn animation
const SAMPLES = 72;
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const wobbleFrames = [0, 1].map(() =>
  ROUTES.map(() =>
    Array.from({ length: SAMPLES + 1 }, () => (rand() - 0.5) * 2 * BOIL_AMPLITUDE)
  )
);
const circleWobble = [0, 1].map(() =>
  Array.from({ length: 48 }, () => (rand() - 0.5) * 2 * 1.9)
);

const playState = {
  progress: ROUTES.map(() => 0),
  circle: 0,
  running: false,
  done: false,
};

let width = 1;
let height = 1;
let dpr = 1;
let activeTl = null;

function evalBezier(route, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  const x =
    uuu * route.p0[0] +
    3 * uu * t * route.p1[0] +
    3 * u * tt * route.p2[0] +
    ttt * route.p3[0];
  const y =
    uuu * route.p0[1] +
    3 * uu * t * route.p1[1] +
    3 * u * tt * route.p2[1] +
    ttt * route.p3[1];
  return [x * width, y * height];
}

function evalTangent(route, t) {
  const u = 1 - t;
  const dx =
    3 * u * u * (route.p1[0] - route.p0[0]) +
    6 * u * t * (route.p2[0] - route.p1[0]) +
    3 * t * t * (route.p3[0] - route.p2[0]);
  const dy =
    3 * u * u * (route.p1[1] - route.p0[1]) +
    6 * u * t * (route.p2[1] - route.p1[1]) +
    3 * t * t * (route.p3[1] - route.p2[1]);
  const len = Math.hypot(dx * width, dy * height) || 1;
  return [(dx * width) / len, (dy * height) / len];
}

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  positionChips();
}

function positionChips() {
  ROUTES.forEach((route, i) => {
    const [x, y] = evalBezier(route, playState.progress[i]);
    chipEls[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  });
}

function drawPitch() {
  const padX = width * 0.045;
  const padY = height * 0.065;
  const pw = width - padX * 2;
  const ph = height - padY * 2;
  const rightX = padX + pw;
  const midY = padY + ph * 0.5;

  ctx.save();
  ctx.strokeStyle = 'rgba(243, 240, 230, 0.34)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer pitch touchlines
  ctx.strokeRect(padX, padY, pw, ph);

  // Halfway arc on left edge
  ctx.beginPath();
  ctx.arc(padX, midY, ph * 0.21, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Penalty box (right side)
  const boxW = pw * 0.24;
  const boxH = ph * 0.62;
  ctx.strokeRect(rightX - boxW, midY - boxH * 0.5, boxW, boxH);

  // Six-yard box
  const sixW = pw * 0.085;
  const sixH = ph * 0.28;
  ctx.strokeRect(rightX - sixW, midY - sixH * 0.5, sixW, sixH);

  // Goal frame extending slightly beyond right touchline
  const goalH = ph * 0.14;
  ctx.strokeStyle = 'rgba(243, 240, 230, 0.55)';
  ctx.strokeRect(rightX, midY - goalH * 0.5, 14, goalH);

  // Penalty spot + D-arc
  const penX = rightX - pw * 0.165;
  ctx.fillStyle = 'rgba(243, 240, 230, 0.5)';
  ctx.beginPath();
  ctx.arc(penX, midY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(243, 240, 230, 0.34)';
  ctx.beginPath();
  ctx.arc(penX, midY, ph * 0.17, Math.PI * 0.68, Math.PI * 1.32);
  ctx.stroke();

  // Defensive "X" chalk marks
  ctx.strokeStyle = 'rgba(243, 240, 230, 0.45)';
  ctx.lineWidth = 2.4;
  DEFENDERS.forEach(([nx, ny]) => {
    const x = nx * width;
    const y = ny * height;
    const s = 8;
    ctx.beginPath();
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(x - s, y + s);
    ctx.stroke();
  });

  ctx.restore();
}

function drawBoilArrow(route, idx, progress, frameIdx) {
  if (progress <= 0.015) return;

  const wobble = wobbleFrames[frameIdx][idx];
  const maxStep = Math.max(2, Math.floor(SAMPLES * progress));

  ctx.save();
  ctx.strokeStyle = '#f3f0e6';
  ctx.lineWidth = route.isGoal ? 4.2 : 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([14, 10]);

  ctx.beginPath();
  for (let s = 0; s <= maxStep; s++) {
    const t = (s / SAMPLES) * Math.min(1, progress / (maxStep / SAMPLES || 1));
    const clampedT = Math.min(progress, s / SAMPLES);
    const [px, py] = evalBezier(route, clampedT);
    const [tx, ty] = evalTangent(route, clampedT);
    const nx = -ty;
    const ny = tx;
    const w = reduced ? 0 : wobble[s];
    const x = px + nx * w;
    const y = py + ny * w;
    if (s === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    void t;
  }
  ctx.stroke();

  // Second lighter chalk pass for hand-drawn marker feel
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = route.isGoal ? 6.5 : 5.2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Hand-drawn arrowhead just behind the moving chip (or at the route tip when seated)
  const headT = Math.max(0.04, progress - 0.035);
  const [hx, hy] = evalBezier(route, headT);
  const [tx, ty] = evalTangent(route, headT);
  const angle = Math.atan2(ty, tx);
  const headLen = 15;
  const spread = 0.52;
  const jitter = reduced ? 0 : (frameIdx === 0 ? 1.1 : -1.1);

  ctx.setLineDash([]);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(
    hx - Math.cos(angle - spread) * headLen + jitter,
    hy - Math.sin(angle - spread) * headLen
  );
  ctx.lineTo(hx, hy);
  ctx.lineTo(
    hx - Math.cos(angle + spread) * headLen,
    hy - Math.sin(angle + spread) * headLen - jitter
  );
  ctx.stroke();

  ctx.restore();
}

function drawGoalCircle(frameIdx) {
  if (playState.circle <= 0.01) return;
  const goalRoute = ROUTES[1];
  const [cx, cy] = evalBezier(goalRoute, 1);
  const rx = 46;
  const ry = 46;
  const cyOff = cy + 6;
  const steps = Math.max(2, Math.floor(46 * playState.circle));
  const wob = circleWobble[frameIdx];

  ctx.save();
  ctx.strokeStyle = '#f3f0e6';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let s = 0; s <= steps; s++) {
    const a = -Math.PI * 0.75 + (s / 46) * Math.PI * 2.15;
    const rOff = reduced ? 0 : wob[s % wob.length];
    const x = cx + Math.cos(a) * (rx + rOff);
    const y = cyOff + Math.sin(a) * (ry + rOff);
    if (s === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Short finish arrow from circled #9 toward the goal
  if (playState.circle > 0.65) {
    const alpha = Math.min(1, (playState.circle - 0.65) / 0.35);
    ctx.globalAlpha = alpha;
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2.8;
    const sx = cx + 52;
    const ex = width * 0.945;
    ctx.beginPath();
    ctx.moveTo(sx, cy);
    ctx.lineTo(ex, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(ex - 11, cy - 7);
    ctx.lineTo(ex, cy);
    ctx.lineTo(ex - 11, cy + 7);
    ctx.stroke();
  }

  ctx.restore();
}

function render(nowMs) {
  const frameIdx = reduced ? 0 : Math.floor(nowMs / BOIL_MS) % 2;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  drawPitch();

  ROUTES.forEach((route, i) => {
    drawBoilArrow(route, i, playState.progress[i], frameIdx);
  });

  drawGoalCircle(frameIdx);
  positionChips();

  requestAnimationFrame(render);
}

function resetPlay() {
  if (activeTl) activeTl.kill();
  playState.progress = ROUTES.map(() => 0);
  playState.circle = 0;
  playState.running = false;
  playState.done = false;
  phaseReadout.textContent = 'Formation set';
  btnText.textContent = 'Run play';
  runBtn.classList.remove('complete');
  footerNote.textContent = '5 runners · near-post finish';
  positionChips();
}

function triggerPlay() {
  if (playState.running) return;
  if (playState.done) {
    resetPlay();
    return;
  }

  if (reduced) {
    playState.progress = ROUTES.map(() => 1);
    playState.circle = 1;
    playState.done = true;
    phaseReadout.textContent = 'Shape seated · #9 circled';
    btnText.textContent = 'Reset board';
    runBtn.classList.add('complete');
    footerNote.textContent = 'Final shape seated · goal chip #9 circled';
    positionChips();
    return;
  }

  playState.running = true;
  phaseReadout.textContent = 'Play in motion…';

  const tl = gsap.timeline({
    onComplete() {
      playState.running = false;
      playState.done = true;
      phaseReadout.textContent = 'Shape seated · #9 circled';
      btnText.textContent = 'Reset board';
      runBtn.classList.add('complete');
      footerNote.textContent = 'Final shape seated · goal chip #9 circled';
    },
  });
  activeTl = tl;

  ROUTES.forEach((route, i) => {
    tl.to(
      playState.progress,
      {
        [i]: 1,
        duration: PLAY_DURATION - route.delay,
        ease: 'power2.inOut',
      },
      route.delay
    );
  });

  tl.to(
    playState,
    {
      circle: 1,
      duration: CIRCLE_DURATION,
      ease: 'power2.out',
    },
    CIRCLE_START
  );
}

runBtn.addEventListener('click', triggerPlay);
window.addEventListener('resize', resize);

resize();
requestAnimationFrame(render);
