const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');

const stateDot = document.getElementById('state-dot');
const stateLabel = document.getElementById('state-label');
const stackedVal = document.getElementById('stacked-val');
const stepsVal = document.getElementById('steps-val');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COILS = 32;
const COIL_RADIUS = 60;
const COIL_RY = 15.5;
const COIL_PITCH = 2.65;
const MAX_STRIDE = 290;
const MIN_STRIDE = 185;
const WALK_DURATION = 1.08;
const DEADZONE = 42;

let W = 1280;
let H = 720;
let dpr = 1;
let groundY = 556;

const pointer = { x: 630, y: 360, moved: false };
const slinky = {
  fromX: 340,
  toX: 630,
  p: 0.44, // Start mid-arc so initial frame showcases the iconic rainbow helix arch
  walking: true,
  flipped: false,
  steps: 0,
  pauseTimer: 0,
  settleBounce: 0,
  lastLandCount: 0,
  dir: 1,
};

let time = 0;
let lastFrame = 0;
let lastHudKey = '';
const coils = [];

function layout(first = false) {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  groundY = Math.round(Math.min(H - 125, Math.max(380, H * 0.78)));

  if (first) {
    slinky.fromX = Math.round(W * 0.27);
    slinky.toX = Math.round(W * 0.495);
    pointer.x = slinky.toX;
    pointer.y = Math.round(H * 0.5);
  } else {
    slinky.fromX = Math.max(90, Math.min(W - 90, slinky.fromX));
    slinky.toX = Math.max(90, Math.min(W - 90, slinky.toX));
  }
}

function startStep(targetX) {
  const origin = slinky.toX;
  const rawDelta = targetX - origin;
  if (Math.abs(rawDelta) < DEADZONE) return;

  const dir = Math.sign(rawDelta);
  const mag = Math.max(MIN_STRIDE, Math.min(MAX_STRIDE, Math.abs(rawDelta)));
  const dest = Math.max(COIL_RADIUS + 42, Math.min(W - COIL_RADIUS - 42, origin + dir * mag));
  if (Math.abs(dest - origin) < DEADZONE * 0.7) return;

  slinky.fromX = origin;
  slinky.toX = dest;
  slinky.dir = Math.sign(dest - origin);
  slinky.p = 0;
  slinky.walking = true;
  slinky.flipped = !slinky.flipped;
  slinky.steps += 1;
  slinky.pauseTimer = 0;
  slinky.lastLandCount = 0;
}

stage.addEventListener('pointermove', (e) => {
  pointer.moved = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});

stage.addEventListener('pointerdown', (e) => {
  pointer.moved = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});

window.addEventListener('resize', () => layout(false));

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function stepSimulation(dt) {
  time += dt;
  slinky.settleBounce *= Math.exp(-9 * dt);

  if (slinky.walking) {
    // Gentle showcase drift before first pointer move; brisk natural walk once pointer moves
    const speed = pointer.moved ? 1 / (REDUCED ? 0.55 : WALK_DURATION) : 0.085;
    slinky.p += dt * speed;
    if (slinky.p >= 1) {
      slinky.p = 1;
      slinky.walking = false;
      slinky.pauseTimer = 0.22;
      slinky.settleBounce = 1.0;
    }
  } else {
    if (slinky.pauseTimer > 0) {
      slinky.pauseTimer -= dt;
    } else if (pointer.moved && Math.abs(pointer.x - slinky.toX) >= DEADZONE) {
      startStep(pointer.x);
    }
  }

  // Compute physical coil coordinates along non-stretching constant-radius arch
  coils.length = 0;
  const span = slinky.toX - slinky.fromX;
  const radiusX = Math.abs(span) * 0.5;
  const midX = (slinky.fromX + slinky.toX) * 0.5;
  const archH = Math.max(132, Math.min(205, radiusX * 1.38));

  let landedCount = 0;
  let liftedCount = 0;

  for (let i = 0; i < COILS; i++) {
    // u = 0 lifts first (top coil of old stack -> bottom coil of new stack)
    const u = i / (COILS - 1);
    const tStart = u * 0.44;
    const tEnd = tStart + 0.56;
    const qRaw = (slinky.p - tStart) / (tEnd - tStart);

    // Physical rainbow index reverses when flipped end-over-end
    const physicalIdx = slinky.flipped ? COILS - 1 - i : i;

    let x;
    let y;
    let tilt;
    let airborne = 0;

    if (qRaw <= 0) {
      // Resting flat on old stack (fromX)
      const h = (COILS - 1 - i) * COIL_PITCH;
      x = slinky.fromX;
      y = groundY - h;
      tilt = 0;
    } else if (qRaw >= 1) {
      // Collapsed flat on new stack (toX)
      landedCount++;
      const h = i * COIL_PITCH;
      const bounce = i === COILS - 1 ? Math.sin(time * 28) * 3.5 * slinky.settleBounce : 0;
      x = slinky.toX;
      y = groundY - h - bounce;
      tilt = 0;
    } else {
      // Continuous smooth radial tilt along arch (avoids discontinuous angle wraps at either foot)
      const q = smoothstep(qRaw);
      const theta = q * Math.PI;
      x = midX - Math.cos(theta) * radiusX * slinky.dir;
      y = groundY - Math.sin(theta) * archH;

      const env = Math.sin(theta);
      tilt = (theta - Math.PI * 0.5) * 0.88 * slinky.dir * (0.35 + 0.65 * env);
      airborne = env;
    }

    coils.push({ i, physicalIdx, x, y, tilt, airborne, qRaw });
  }

  if (landedCount > slinky.lastLandCount && landedCount < COILS) {
    slinky.settleBounce = Math.min(0.65, slinky.settleBounce + 0.14);
  }
  slinky.lastLandCount = landedCount;

  // HUD
  const mode = !slinky.walking
    ? 'Collapsed Flat'
    : slinky.flipped
      ? 'Flipped Arc'
      : 'Mid-arc Helix';
  const stackStr = `${slinky.walking ? landedCount : COILS}/${COILS}`;
  const stepStr = String(slinky.steps);
  const key = `${mode}|${stackStr}|${stepStr}`;
  if (key !== lastHudKey) {
    lastHudKey = key;
    stateLabel.textContent = mode;
    stateDot.className = `dot ${!slinky.walking ? 'flat' : slinky.flipped ? 'flip' : ''}`;
    stackedVal.textContent = stackStr;
    stepsVal.textContent = stepStr;
  }
}

function zincHue(physicalIdx, tilt, isBack = false) {
  // Galvanized rainbow zinc-chromate spectrum (anodized metallic oil-slick shift)
  const base = (physicalIdx / COILS) * 285 + (slinky.flipped ? 165 : 185) + tilt * 34 + Math.sin(time * 0.9) * 10;
  const h = ((base % 360) + 360) % 360;
  return { h, s: isBack ? 32 : 58, l: isBack ? 32 : 70 };
}

function drawBackdrop() {
  // Satin obsidian studio backdrop
  const bg = ctx.createRadialGradient(W * 0.5, groundY - 120, 40, W * 0.5, groundY - 80, W * 0.72);
  bg.addColorStop(0, '#232630');
  bg.addColorStop(0.55, '#15171d');
  bg.addColorStop(1, '#0d0e12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Overhead studio softbox glow halo behind the arch
  const midX = slinky.walking ? (slinky.fromX + slinky.toX) * 0.5 : slinky.toX;
  const halo = ctx.createRadialGradient(midX, groundY - 150, 20, midX, groundY - 120, 340);
  halo.addColorStop(0, 'rgba(130, 175, 220, 0.14)');
  halo.addColorStop(0.5, 'rgba(175, 130, 210, 0.06)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, groundY);

  // Brushed slate plinth floor surface
  const floor = ctx.createLinearGradient(0, groundY, 0, H);
  floor.addColorStop(0, '#22252e');
  floor.addColorStop(0.22, '#181a21');
  floor.addColorStop(1, '#0e0f14');
  ctx.fillStyle = floor;
  ctx.fillRect(0, groundY, W, H - groundY);

  // Subtle horizon line on plinth
  ctx.strokeStyle = 'rgba(242, 240, 235, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(W, groundY);
  ctx.stroke();

  // Architectural drafting ruler tick marks along plinth
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 240, 235, 0.16)';
  ctx.fillStyle = 'rgba(242, 240, 235, 0.34)';
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const startTick = 80;
  for (let x = startTick; x <= W - 80; x += 20) {
    const major = (x - startTick) % 100 === 0;
    const h = major ? 11 : 5;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY + h);
    ctx.stroke();
    if (major) {
      ctx.fillText(String(Math.round(x - startTick)), x, groundY + 24);
    }
  }
  ctx.restore();

  // Faint non-stretching stride arc guide between anchor stacks when walking
  if (slinky.walking) {
    const rx = Math.abs(slinky.toX - slinky.fromX) * 0.5;
    const mx = (slinky.fromX + slinky.toX) * 0.5;
    const ah = Math.max(132, Math.min(205, rx * 1.38));
    ctx.save();
    ctx.strokeStyle = 'rgba(111, 226, 220, 0.15)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.ellipse(mx, groundY, rx, ah, 0, Math.PI, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small footfall markers
    ctx.fillStyle = 'rgba(242, 240, 235, 0.38)';
    for (const fx of [slinky.fromX, slinky.toX]) {
      ctx.beginPath();
      ctx.arc(fx, groundY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGroundShadowsAndReflection() {
  // Cast shadows under each resting or airborne coil
  ctx.save();
  if (slinky.walking) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(slinky.fromX, groundY + 2, COIL_RADIUS * 1.06, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(slinky.toX, groundY + 2, COIL_RADIUS * 1.06, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(slinky.toX, groundY + 2, COIL_RADIUS * 1.15, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < coils.length; i += 2) {
    const c = coils[i];
    if (c.airborne > 0.05) {
      const a = 0.2 * (1 - c.airborne * 0.55);
      const r = COIL_RADIUS * (0.9 + c.airborne * 0.35);
      ctx.fillStyle = `rgba(0, 0, 0, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(c.x, groundY + 2, r, 10 + c.airborne * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle mirror reflection fading smoothly out before bottom edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, groundY, W, 92);
  ctx.clip();
  ctx.globalAlpha = 0.17;
  for (let i = coils.length - 1; i >= 0; i -= 2) {
    const c = coils[i];
    const ry = groundY + (groundY - c.y) * 0.42;
    if (ry > groundY + 90) continue;
    const fade = 1 - (ry - groundY) / 90;
    const { h } = zincHue(c.physicalIdx, c.tilt, false);
    ctx.strokeStyle = `hsla(${h.toFixed(1)}, 62%, 72%, ${(fade * 0.65).toFixed(3)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(c.x, ry, COIL_RADIUS, COIL_RY * 0.55, -c.tilt * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoilHalf(c, isFront) {
  const { h, s, l } = zincHue(c.physicalIdx, c.tilt, !isFront);
  const startAng = isFront ? 0 : Math.PI;
  const endAng = isFront ? Math.PI : Math.PI * 2;

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.tilt);

  // Dark brushed zinc flat-ribbon edge
  ctx.strokeStyle = isFront ? `hsl(${h.toFixed(1)}, ${s - 18}%, 26%)` : '#1a1d24';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.ellipse(0, 1.4, COIL_RADIUS, COIL_RY, 0, startAng, endAng);
  ctx.stroke();

  // Main iridescent rainbow zinc face
  const grad = ctx.createLinearGradient(-COIL_RADIUS, 0, COIL_RADIUS, 0);
  if (isFront) {
    grad.addColorStop(0.0, `hsl(${((h - 32 + 360) % 360).toFixed(1)}, ${s}%, ${l - 14}%)`);
    grad.addColorStop(0.28, `hsl(${h.toFixed(1)}, ${s + 14}%, ${l + 8}%)`);
    grad.addColorStop(0.52, '#f5f8fc');
    grad.addColorStop(0.76, `hsl(${((h + 44) % 360).toFixed(1)}, ${s + 10}%, ${l}%)`);
    grad.addColorStop(1.0, `hsl(${((h + 88) % 360).toFixed(1)}, ${s - 10}%, ${l - 20}%)`);
  } else {
    grad.addColorStop(0.0, `hsl(${((h - 24 + 360) % 360).toFixed(1)}, ${s}%, ${l - 6}%)`);
    grad.addColorStop(0.5, `hsl(${((h + 24) % 360).toFixed(1)}, ${s}%, ${l + 10}%)`);
    grad.addColorStop(1.0, `hsl(${((h + 68) % 360).toFixed(1)}, ${s}%, ${l - 8}%)`);
  }

  ctx.strokeStyle = grad;
  ctx.lineWidth = isFront ? 3.5 : 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, COIL_RADIUS, COIL_RY, 0, startAng, endAng);
  ctx.stroke();

  // Ultra-crisp top bevel specular glint on front rim
  if (isFront) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.38 + c.airborne * 0.28).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, -1.0, COIL_RADIUS - 0.6, COIL_RY - 0.4, 0, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPointerReticle() {
  if (!pointer.moved) return;
  ctx.save();
  ctx.translate(pointer.x, groundY);
  ctx.strokeStyle = 'rgba(111, 226, 220, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(0, -18);
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop();
  drawGroundShadowsAndReflection();

  // Sort strictly by Y (bottom-to-top stacking) so overlapping front/back rings occlude properly
  const sorted = coils.slice().sort((a, b) => b.y - a.y);

  // Draw all rear halves first, then all front halves for believable hollow bore occlusion
  for (const c of sorted) drawCoilHalf(c, false);
  for (const c of sorted) drawCoilHalf(c, true);

  // Inner subtle highlight sheen inside the top ring when resting flat
  if (!slinky.walking) {
    const top = coils[COILS - 1];
    if (top) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(top.x, top.y, COIL_RADIUS - 3, COIL_RY - 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawPointerReticle();
}

function tick(now) {
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  stepSimulation(dt);
  render();
  requestAnimationFrame(tick);
}

layout(true);
stepSimulation(0.001);
render();
requestAnimationFrame(tick);
