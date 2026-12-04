/**
 * Multi-segment Verlet suspension span bouncing under a rolling weight.
 *
 * Two coupled Verlet chains — a parabolic main suspension cable and an elastically stiff
 * roadway deck — are tied together by vertical suspender rods between twin steel pylons.
 * A heavy rolling carriage traverses the span, transferring dynamic load into the nearest
 * deck segments so deflection waves, cable tension shifts and elastic rebounds travel along
 * the bridge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 26; // deck and main-cable segments between the two towers
const GRAVITY = 720; // downward acceleration in px/s^2
const DAMPING = 0.99; // velocity damping per substep
const ROLL_SPEED = 1.45; // radians/sec for the periodic carriage traverse
const LOAD_FORCE = 26500; // downward force applied by the rolling steel weight
const BEND_STIFFNESS = 0.24; // deck girder bending resistance (0..0.5)
const ITERATIONS = 14; // constraint solver passes per substep
const WARMUP_STEPS = 70; // pre-simulation steps so initial sag is established on frame 0
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const posEl = document.querySelector('[data-pos]');
const sagEl = document.querySelector('[data-sag]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let spanLeft = 180;
let spanRight = 1100;
let deckBaseY = 470;
let towerTopY = 235;
let anchorY = 555;
let segLen = 35;

const N = SEGMENTS + 1;
// Deck nodes
const dx = new Float32Array(N);
const dy = new Float32Array(N);
const dox = new Float32Array(N);
const doy = new Float32Array(N);
// Main cable nodes
const cx = new Float32Array(N);
const cy = new Float32Array(N);
const cox = new Float32Array(N);
const coy = new Float32Array(N);
// Rest lengths
const cableRest = new Float32Array(SEGMENTS);
const hangerRest = new Float32Array(N);
const hangerStrain = new Float32Array(N);

function buildBridge() {
  spanLeft = width * 0.14;
  spanRight = width * 0.86;
  const spanW = spanRight - spanLeft;
  segLen = spanW / SEGMENTS;
  deckBaseY = height * 0.67;
  towerTopY = height * 0.34;
  anchorY = height * 0.81;

  const sagDepth = (deckBaseY - towerTopY) * 0.78;

  for (let i = 0; i < N; i++) {
    const t = i / SEGMENTS;
    const x = spanLeft + t * spanW;
    dx[i] = dox[i] = x;
    dy[i] = doy[i] = deckBaseY;

    // Parabolic suspension cable curve between tower tops.
    const parabola = 4 * t * (1 - t);
    const cableY = towerTopY + parabola * sagDepth;
    cx[i] = cox[i] = x;
    cy[i] = coy[i] = cableY;
    hangerRest[i] = deckBaseY - cableY;
  }

  for (let i = 0; i < SEGMENTS; i++) {
    cableRest[i] = Math.hypot(cx[i + 1] - cx[i], cy[i + 1] - cy[i]);
  }
}

const pointer = { active: false, x: 0, y: 0 };
hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function getCarriageParam(clock) {
  // Oscillates smoothly from 0.12 to 0.88 of the span; starts at ~0.22 on frame 0.
  return 0.5 - 0.38 * Math.cos(clock * ROLL_SPEED + 0.72);
}

function stepPhysics(dt, clock) {
  const dt2 = dt * dt;
  const u = getCarriageParam(clock);
  const fIdx = u * SEGMENTS;
  const i0 = Math.max(1, Math.min(SEGMENTS - 1, Math.floor(fIdx)));
  const i1 = Math.min(SEGMENTS - 1, i0 + 1);
  const frac = fIdx - i0;

  // Dynamic bounce excitation as the rolling weight hits subtle deck joints.
  const dynamicPulse = 1 + 0.24 * Math.sin(clock * 6.5);

  for (let i = 1; i < SEGMENTS; i++) {
    // Deck Verlet integration
    const vx = (dx[i] - dox[i]) * DAMPING;
    const vy = (dy[i] - doy[i]) * DAMPING;
    dox[i] = dx[i];
    doy[i] = dy[i];

    let fy = GRAVITY;
    if (i === i0) fy += LOAD_FORCE * (1 - frac) * dynamicPulse;
    if (i === i1) fy += LOAD_FORCE * frac * dynamicPulse;

    if (pointer.active) {
      const distX = Math.abs(dx[i] - pointer.x);
      if (distX < 90) {
        fy += (1 - distX / 90) * 14000;
      }
    }

    dx[i] += vx;
    dy[i] += vy + fy * dt2;

    // Cable Verlet integration
    const cvx = (cx[i] - cox[i]) * DAMPING;
    const cvy = (cy[i] - coy[i]) * DAMPING;
    cox[i] = cx[i];
    coy[i] = cy[i];
    cx[i] += cvx;
    cy[i] += cvy + GRAVITY * 0.42 * dt2;
  }

  // Pin endpoints at towers.
  dx[0] = dox[0] = spanLeft;
  dy[0] = doy[0] = deckBaseY;
  dx[SEGMENTS] = dox[SEGMENTS] = spanRight;
  dy[SEGMENTS] = doy[SEGMENTS] = deckBaseY;

  cx[0] = cox[0] = spanLeft;
  cy[0] = coy[0] = towerTopY;
  cx[SEGMENTS] = cox[SEGMENTS] = spanRight;
  cy[SEGMENTS] = coy[SEGMENTS] = towerTopY;

  // Constraint relaxation.
  for (let iter = 0; iter < ITERATIONS; iter++) {
    // Deck structural links
    for (let i = 0; i < SEGMENTS; i++) {
      const ex = dx[i + 1] - dx[i];
      const ey = dy[i + 1] - dy[i];
      const d = Math.hypot(ex, ey) + 0.0001;
      const diff = (d - segLen) / d;
      if (i === 0) {
        dx[i + 1] -= ex * diff;
        dy[i + 1] -= ey * diff;
      } else if (i + 1 === SEGMENTS) {
        dx[i] += ex * diff;
        dy[i] += ey * diff;
      } else {
        const h = diff * 0.5;
        dx[i] += ex * h;
        dy[i] += ey * h;
        dx[i + 1] -= ex * h;
        dy[i + 1] -= ey * h;
      }
    }

    // Deck girder bending stiffness (next-nearest neighbor distance)
    const twoSeg = segLen * 2;
    for (let i = 0; i < SEGMENTS - 1; i++) {
      const ex = dx[i + 2] - dx[i];
      const ey = dy[i + 2] - dy[i];
      const d = Math.hypot(ex, ey) + 0.0001;
      const diff = ((d - twoSeg) / d) * BEND_STIFFNESS;
      if (i > 0) {
        dx[i] += ex * diff * 0.5;
        dy[i] += ey * diff * 0.5;
      }
      if (i + 2 < SEGMENTS) {
        dx[i + 2] -= ex * diff * 0.5;
        dy[i + 2] -= ey * diff * 0.5;
      }
    }

    // Main catenary cable links
    for (let i = 0; i < SEGMENTS; i++) {
      const ex = cx[i + 1] - cx[i];
      const ey = cy[i + 1] - cy[i];
      const d = Math.hypot(ex, ey) + 0.0001;
      const diff = (d - cableRest[i]) / d;
      if (i === 0) {
        cx[i + 1] -= ex * diff;
        cy[i + 1] -= ey * diff;
      } else if (i + 1 === SEGMENTS) {
        cx[i] += ex * diff;
        cy[i] += ey * diff;
      } else {
        const h = diff * 0.5;
        cx[i] += ex * h;
        cy[i] += ey * h;
        cx[i + 1] -= ex * h;
        cy[i + 1] -= ey * h;
      }
    }

    // Vertical suspender hangers (tension-only rods linking cable to deck)
    for (let i = 1; i < SEGMENTS; i++) {
      const ex = dx[i] - cx[i];
      const ey = dy[i] - cy[i];
      const d = Math.hypot(ex, ey) + 0.0001;
      const rest = hangerRest[i];
      if (d > rest) {
        const diff = (d - rest) / d;
        // Cable is lighter than deck so cable takes 62% of pull, deck 38%.
        cx[i] += ex * diff * 0.62;
        cy[i] += ey * diff * 0.62;
        dx[i] -= ex * diff * 0.38;
        dy[i] -= ey * diff * 0.38;
        if (iter === ITERATIONS - 1) {
          hangerStrain[i] = Math.min(1, (d - rest) * 0.28);
        }
      } else if (iter === ITERATIONS - 1) {
        hangerStrain[i] *= 0.7;
      }
    }
  }
}

function render(clock) {
  ctx.clearRect(0, 0, width, height);

  // Architectural drafting grid.
  ctx.strokeStyle = 'rgba(21, 24, 30, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridStep = 44;
  for (let gx = gridStep; gx < width; gx += gridStep) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = gridStep; gy < height; gy += gridStep) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // Reference datum line (unloaded deck elevation).
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(21, 24, 30, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(spanLeft - 40, deckBaseY);
  ctx.lineTo(spanRight + 40, deckBaseY);
  ctx.stroke();
  ctx.restore();

  // Ground embankment & abutments.
  ctx.fillStyle = 'rgba(21, 24, 30, 0.05)';
  ctx.fillRect(0, anchorY, width, height - anchorY);
  ctx.strokeStyle = 'rgba(21, 24, 30, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, anchorY);
  ctx.lineTo(width, anchorY);
  ctx.stroke();

  // Approach ramps left & right.
  ctx.strokeStyle = '#1d222b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, deckBaseY);
  ctx.lineTo(spanLeft, deckBaseY);
  ctx.moveTo(spanRight, deckBaseY);
  ctx.lineTo(width, deckBaseY);
  ctx.stroke();

  // Back-stay anchor cables from tower tops to ground blocks.
  const leftAnchorX = Math.max(24, spanLeft - (spanRight - spanLeft) * 0.14);
  const rightAnchorX = Math.min(width - 24, spanRight + (spanRight - spanLeft) * 0.14);
  ctx.strokeStyle = '#3d4552';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(leftAnchorX, anchorY);
  ctx.lineTo(spanLeft, towerTopY);
  ctx.moveTo(spanRight, towerTopY);
  ctx.lineTo(rightAnchorX, anchorY);
  ctx.stroke();

  // Suspender rods color-coded by tension load.
  for (let i = 1; i < SEGMENTS; i++) {
    const s = hangerStrain[i];
    const r = Math.round(78 + s * 148);
    const g = Math.round(86 - s * 16);
    const b = Math.round(98 - s * 72);
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 1.3 + s * 1.4;
    ctx.beginPath();
    ctx.moveTo(cx[i], cy[i]);
    ctx.lineTo(dx[i], dy[i]);
    ctx.stroke();
  }

  // Main suspension cable.
  ctx.strokeStyle = '#d9461a';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    if (i === 0) ctx.moveTo(cx[i], cy[i]);
    else ctx.lineTo(cx[i], cy[i]);
  }
  ctx.stroke();

  // Roadway deck truss & girder beam.
  ctx.strokeStyle = 'rgba(21, 24, 30, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < SEGMENTS; i++) {
    ctx.moveTo(dx[i], dy[i] + 10);
    ctx.lineTo(dx[i + 1], dy[i + 1] + 10);
    ctx.moveTo(dx[i], dy[i]);
    ctx.lineTo(dx[i + 1], dy[i + 1] + 10);
    ctx.moveTo(dx[i + 1], dy[i + 1]);
    ctx.lineTo(dx[i], dy[i] + 10);
  }
  ctx.stroke();

  ctx.strokeStyle = '#15181e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    if (i === 0) ctx.moveTo(dx[i], dy[i]);
    else ctx.lineTo(dx[i], dy[i]);
  }
  ctx.stroke();

  // Twin steel pylons (towers).
  const drawTower = (tx) => {
    const wTop = 10;
    const wBot = 20;
    ctx.fillStyle = '#1d222b';
    ctx.beginPath();
    ctx.moveTo(tx - wTop * 0.5, towerTopY - 8);
    ctx.lineTo(tx + wTop * 0.5, towerTopY - 8);
    ctx.lineTo(tx + wBot * 0.5, anchorY);
    ctx.lineTo(tx - wBot * 0.5, anchorY);
    ctx.closePath();
    ctx.fill();

    // Saddle cap at top of pylon.
    ctx.fillStyle = '#d9461a';
    ctx.beginPath();
    ctx.arc(tx, towerTopY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Concrete pier footing.
    ctx.fillStyle = '#2d333f';
    ctx.fillRect(tx - 16, anchorY - 8, 32, 14);
  };
  drawTower(spanLeft);
  drawTower(spanRight);

  // Rolling steel weight carriage positioned accurately on the flexed deck.
  const u = getCarriageParam(clock);
  const fIdx = u * SEGMENTS;
  const i0 = Math.max(0, Math.min(SEGMENTS - 1, Math.floor(fIdx)));
  const frac = fIdx - i0;
  const wx = dx[i0] + (dx[i0 + 1] - dx[i0]) * frac;
  const wy = dy[i0] + (dy[i0 + 1] - dy[i0]) * frac;
  const slope = Math.atan2(dy[i0 + 1] - dy[i0], dx[i0 + 1] - dx[i0]);
  const wheelR = 23;
  const nx = Math.sin(slope);
  const ny = -Math.cos(slope);
  const centerX = wx + nx * (wheelR + 3);
  const centerY = wy + ny * (wheelR + 3);

  // Deflection callout arrow under the carriage.
  const sagPx = Math.max(0, wy - deckBaseY);
  if (sagPx > 3) {
    ctx.strokeStyle = 'rgba(217, 70, 26, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(wx, deckBaseY);
    ctx.lineTo(wx, wy);
    ctx.stroke();
  }

  // Draw rolling machined wheel with rotating spokes.
  ctx.save();
  ctx.translate(centerX, centerY);
  const rollAngle = ((wx - spanLeft) / wheelR);
  ctx.rotate(rollAngle);

  ctx.fillStyle = '#d9461a';
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#15181e';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = '#ebeae3';
  ctx.lineWidth = 2.2;
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (wheelR - 5), Math.sin(a) * (wheelR - 5));
    ctx.lineTo(-Math.cos(a) * (wheelR - 5), -Math.sin(a) * (wheelR - 5));
    ctx.stroke();
  }

  ctx.fillStyle = '#15181e';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ebeae3';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Compute maximum sag across the entire deck for live engineering readout.
  let maxSag = 0;
  for (let i = 1; i < SEGMENTS; i++) {
    const s = dy[i] - deckBaseY;
    if (s > maxSag) maxSag = s;
  }
  posEl.textContent = `${Math.round(u * 100)}%`;
  sagEl.textContent = (maxSag * 2.4).toFixed(1).padStart(4, '0');
}

let simClock = 0;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBridge();
  for (let i = 0; i < WARMUP_STEPS; i++) {
    simClock += 1 / 120;
    stepPhysics(1 / 120, simClock);
  }
  render(simClock);
}

new ResizeObserver(resize).observe(hero);
resize();

let lastTime = performance.now();
let accum = 0;
const SUB_DT = 1 / 120;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= SUB_DT && steps < 10) {
    simClock += SUB_DT;
    stepPhysics(SUB_DT, simClock);
    accum -= SUB_DT;
    steps++;
  }
  render(simClock);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
