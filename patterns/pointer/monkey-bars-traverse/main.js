const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const handleEl = document.getElementById('traverse-handle');
const readRung = document.getElementById('read-rung');
const readSpeed = document.getElementById('read-speed');
const readState = document.getElementById('read-state');
const resetBtn = document.getElementById('reset-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const WORLD_W = 1280;
const WORLD_H = 720;
const RAIL_Y = 258;
const GROUND_Y = 636;
const PLATFORM_Y = 448;
const RUNG_COUNT = 8;
const RUNG_START_X = 240;
const RUNG_END_X = 1040;
const RUNG_SPACING = (RUNG_END_X - RUNG_START_X) / (RUNG_COUNT - 1);

const rungs = Array.from({ length: RUNG_COUNT }, (_, i) => ({
  index: i,
  x: RUNG_START_X + i * RUNG_SPACING,
  y: RAIL_Y,
  chalk: 0.3 + (i % 3) * 0.14,
}));

const clouds = [
  { x: 180, y: 120, w: 220, h: 36, speed: 6, alpha: 0.5 },
  { x: 640, y: 90, w: 280, h: 42, speed: 4.5, alpha: 0.46 },
  { x: 1020, y: 158, w: 190, h: 30, speed: 7, alpha: 0.42 },
  { x: 420, y: 196, w: 160, h: 24, speed: 5.5, alpha: 0.28 },
];

const chalkPuffs = [];
const MAX_CHALK = 42;

const state = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  dpr: 1,
  scale: 1,
  ox: 0,
  oy: 0,
  time: 0,
  dragging: false,
  hovering: false,
  pointerX: RUNG_START_X,
  pointerY: RAIL_Y + 90,
  progress: 0, // 0 = rung 1, 1 = rung 8
  targetProgress: 0,
  vel: 0,
  bodyX: RUNG_START_X,
  bodyY: RAIL_Y + 92,
  swingAngle: 0,
  swingVel: 0,
  phase: 'hang', // 'hang' | 'flight' | 'landed'
  flightMix: 0,
  landMix: 0,
  activeRung: 0,
  lastPuffX: RUNG_START_X,
  trail: [],
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function spawnChalk(x, y, count = 4, vxBase = -40) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    if (chalkPuffs.length >= MAX_CHALK) chalkPuffs.shift();
    chalkPuffs.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 10,
      vx: vxBase + (Math.random() - 0.5) * 48,
      vy: -24 + Math.random() * 52,
      r: 3 + Math.random() * 7,
      life: 0,
      maxLife: 0.75 + Math.random() * 0.55,
    });
  }
}

function toWorldX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return (clientX - rect.left - state.ox) / state.scale;
}

function toWorldY(clientY) {
  const rect = canvas.getBoundingClientRect();
  return (clientY - rect.top - state.oy) / state.scale;
}

function syncHandlePosition() {
  const wx = state.progress < 0.08 ? RUNG_START_X : lerp(RUNG_START_X, RUNG_END_X, state.progress);
  const left = state.ox + (wx - 70) * state.scale;
  const top = state.oy + (RAIL_Y - 18) * state.scale;
  handleEl.style.left = `${left}px`;
  handleEl.style.top = `${top}px`;
  handleEl.style.width = `${140 * state.scale}px`;
  handleEl.style.height = `${300 * state.scale}px`;
  handleEl.setAttribute('aria-valuenow', String(state.activeRung + 1));
}

function resize() {
  state.vw = window.innerWidth;
  state.vh = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(state.vw * state.dpr);
  canvas.height = Math.round(state.vh * state.dpr);
  state.scale = Math.min(state.vw / WORLD_W, state.vh / WORLD_H);
  state.ox = (state.vw - WORLD_W * state.scale) * 0.5;
  state.oy = (state.vh - WORLD_H * state.scale) * 0.5;
  syncHandlePosition();
}

function resetTraverse() {
  state.dragging = false;
  state.pointerX = RUNG_START_X;
  state.targetProgress = 0;
  state.progress = 0;
  state.vel = 0;
  state.swingAngle = 0;
  state.swingVel = 0;
  state.flightMix = 0;
  state.landMix = 0;
  state.phase = 'hang';
  state.activeRung = 0;
  state.trail.length = 0;
  chalkPuffs.length = 0;
  syncHandlePosition();
  updateHud();
}

function updateHud() {
  const rungNum = String(state.activeRung + 1).padStart(2, '0');
  readRung.textContent = `${rungNum} / 08`;
  const speedMs = Math.min(9.9, Math.abs(state.vel) * 4.2);
  readSpeed.textContent = `${speedMs.toFixed(1)} m/s`;
  readState.className = 'state-pill';
  if (state.phase === 'flight') {
    readState.textContent = 'Mid-Flight';
    readState.classList.add('flight');
  } else if (state.phase === 'landed') {
    readState.textContent = 'Hooked';
    readState.classList.add('landed');
  } else {
    readState.textContent = 'Hang';
  }
}

function onPointerDown(e) {
  state.dragging = true;
  state.hovering = true;
  const wx = toWorldX(e.clientX);
  const wy = toWorldY(e.clientY);
  state.pointerX = clamp(wx, RUNG_START_X, RUNG_END_X);
  state.pointerY = wy;
  state.targetProgress = clamp((wx - RUNG_START_X) / (RUNG_END_X - RUNG_START_X), 0, 1);
  if (stage.setPointerCapture) {
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {}
  }
  spawnChalk(state.bodyX, RAIL_Y + 6, 4, -20);
}

function onPointerMove(e) {
  const wx = toWorldX(e.clientX);
  const wy = toWorldY(e.clientY);
  state.pointerX = clamp(wx, RUNG_START_X, RUNG_END_X);
  state.pointerY = wy;
  state.hovering = true;
  if (state.dragging) {
    state.targetProgress = clamp((wx - RUNG_START_X) / (RUNG_END_X - RUNG_START_X), 0, 1);
  }
}

function onPointerUp() {
  if (!state.dragging) return;
  state.dragging = false;
  if (state.progress > 0.88) {
    state.targetProgress = 1;
  } else {
    const snapIdx = Math.round(state.progress * (RUNG_COUNT - 1));
    state.targetProgress = snapIdx / (RUNG_COUNT - 1);
  }
}

function onKeyDown(e) {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault();
    state.targetProgress = clamp(state.targetProgress + 1 / (RUNG_COUNT - 1), 0, 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault();
    state.targetProgress = clamp(state.targetProgress - 1 / (RUNG_COUNT - 1), 0, 1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    resetTraverse();
  }
}

handleEl.addEventListener('pointerdown', onPointerDown);
stage.addEventListener('pointerdown', (e) => {
  if (e.target === resetBtn) return;
  onPointerDown(e);
});
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerUp);
handleEl.addEventListener('keydown', onKeyDown);
resetBtn.addEventListener('click', resetTraverse);
window.addEventListener('resize', resize);

function step(dt) {
  state.time += dt;

  // Drift clouds gently across noon sky
  if (!reducedMotion) {
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - c.w > WORLD_W + 60) c.x = -c.w - 40;
    }
  }

  // Smooth spring motion toward targetProgress (snappy enough to catch rung 8 cleanly)
  const stiffness = reducedMotion ? 22 : 19.5;
  const damping = reducedMotion ? 9 : 6.8;
  const diff = state.targetProgress - state.progress;
  const acc = diff * stiffness - state.vel * damping;
  state.vel += acc * dt;
  state.progress = clamp(state.progress + state.vel * dt, 0, 1);

  // Determine iconic posture mix:
  // - Near rung 1 (progress < 0.14): peaceful hang
  // - Mid-span (0.16..0.78) while moving OR actively dragging: unmistakable stretched mid-flight pose
  // - Far platform (progress > 0.80): both arms hooked beside the far landing deck
  const midZone = smoothstep(0.14, 0.26, state.progress) * (1 - smoothstep(0.72, 0.86, state.progress));
  const movingHard = smoothstep(0.12, 0.36, Math.abs(state.vel)) * (1 - smoothstep(0.8, 0.92, state.progress));
  const targetFlight = Math.max(midZone * (state.dragging ? 1 : 0.72), movingHard);
  const targetLand = smoothstep(0.8, 0.9, state.progress);

  state.flightMix = lerp(state.flightMix, targetFlight, clamp(dt * 8, 0, 1));
  state.landMix = lerp(state.landMix, targetLand, clamp(dt * 8, 0, 1));

  if (state.landMix > 0.55) {
    state.phase = 'landed';
  } else if (state.flightMix > 0.45) {
    state.phase = 'flight';
  } else {
    state.phase = 'hang';
  }

  state.activeRung = clamp(Math.round(state.progress * (RUNG_COUNT - 1)), 0, RUNG_COUNT - 1);

  // Natural pendulum sway layered on top of posture
  const idleSway = reducedMotion ? 0 : Math.sin(state.time * 1.9) * 0.045;
  const desiredSwing = clamp(state.vel * 0.65 + (state.flightMix * 0.58) + (state.landMix * 0.22) + idleSway, -0.7, 0.98);
  const swingAcc = (desiredSwing - state.swingAngle) * 14 - state.swingVel * 4.5;
  state.swingVel += swingAcc * dt;
  state.swingAngle += state.swingVel * dt;

  const anchorX = lerp(RUNG_START_X, RUNG_END_X, state.progress);
  state.bodyX = anchorX;
  state.bodyY = RAIL_Y + lerp(98, 62, state.flightMix) - state.landMix * 14;

  // Chalk puff emissions during launch, mid-flight reach, and far catch
  if (Math.abs(state.bodyX - state.lastPuffX) > 46) {
    spawnChalk(state.bodyX - 24, RAIL_Y + 12, 3, -45 - Math.abs(state.vel) * 35);
    state.lastPuffX = state.bodyX;
  }

  // Record crisp momentum arc trail across bars
  if (state.progress > 0.03) {
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(state.bodyX - last.x, state.bodyY - last.y) > 14) {
      state.trail.push({ x: state.bodyX, y: state.bodyY + 8 });
      if (state.trail.length > 72) state.trail.shift();
    }
  } else if (state.trail.length && state.progress < 0.01) {
    state.trail.length = 0;
  }

  for (let i = chalkPuffs.length - 1; i >= 0; i--) {
    const p = chalkPuffs[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 28 * dt;
    p.r += 8 * dt;
    if (p.life >= p.maxLife) chalkPuffs.splice(i, 1);
  }

  syncHandlePosition();
  updateHud();
}

function drawSkyAndBackdrop() {
  // Full-bleed noon sky gradient across viewport
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  skyGrad.addColorStop(0, '#4f97d3');
  skyGrad.addColorStop(0.42, '#86bfe9');
  skyGrad.addColorStop(0.76, '#cbe6f7');
  skyGrad.addColorStop(0.88, '#e3f1f9');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-1000, -500, WORLD_W + 2000, WORLD_H + 1000);

  // Subtle high noon sun halo upper-center-right
  const sunX = 910;
  const sunY = 92;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 320);
  sunGlow.addColorStop(0, 'rgba(255, 253, 240, 0.72)');
  sunGlow.addColorStop(0.28, 'rgba(255, 248, 214, 0.24)');
  sunGlow.addColorStop(1, 'rgba(255, 248, 214, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, WORLD_W, 440);

  // Crisp wispy cirrus clouds
  for (const c of clouds) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha})`;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - c.w * 0.24, c.y + 4, c.w * 0.28, c.h * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.26, c.y + 3, c.w * 0.24, c.h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Distant sunlit park treeline silhouette
  ctx.fillStyle = '#97bfa4';
  ctx.beginPath();
  ctx.moveTo(-600, GROUND_Y);
  for (let x = -600; x <= WORLD_W + 600; x += 68) {
    const h = 24 + Math.sin(x * 0.011) * 14 + Math.cos(x * 0.029) * 10;
    ctx.quadraticCurveTo(x + 34, GROUND_Y - h - 22, x + 68, GROUND_Y - h * 0.45);
  }
  ctx.lineTo(WORLD_W + 600, GROUND_Y + 40);
  ctx.closePath();
  ctx.fill();

  // Closer warm meadow slope
  ctx.fillStyle = '#7ea879';
  ctx.beginPath();
  ctx.moveTo(-600, GROUND_Y);
  for (let x = -600; x <= WORLD_W + 600; x += 120) {
    const dip = Math.sin(x * 0.008 + 1.2) * 8;
    ctx.lineTo(x, GROUND_Y - 12 + dip);
  }
  ctx.lineTo(WORLD_W + 600, GROUND_Y + 40);
  ctx.closePath();
  ctx.fill();

  // Ground plane: sunlit park lawn + engineered wood-chip safety pit
  const grassGrad = ctx.createLinearGradient(0, GROUND_Y - 6, 0, WORLD_H + 140);
  grassGrad.addColorStop(0, '#6a985f');
  grassGrad.addColorStop(0.24, '#5a8750');
  grassGrad.addColorStop(1, '#446b3c');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(-1000, GROUND_Y - 4, WORLD_W + 2000, 420);

  // Mulch / rubberized safety track directly under monkey bars
  const pitLeft = 100;
  const pitRight = 1180;
  ctx.fillStyle = '#c8b493';
  ctx.beginPath();
  ctx.roundRect(pitLeft, GROUND_Y + 2, pitRight - pitLeft, 54, 10);
  ctx.fill();
  ctx.strokeStyle = '#9c8663';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cast noon shadow of the gantry onto the safety track
  ctx.fillStyle = 'rgba(42, 62, 58, 0.24)';
  ctx.fillRect(190, GROUND_Y + 14, 900, 8);
  ctx.fillRect(190, GROUND_Y + 28, 900, 8);
  for (const r of rungs) {
    ctx.fillRect(r.x - 10, GROUND_Y + 14, 6, 22);
  }
  // Dynamic shadow of swinging figure
  const figShadowX = state.bodyX - 16;
  const figShadowScale = clamp(1 - (GROUND_Y - state.bodyY) / 680, 0.4, 1);
  ctx.fillStyle = `rgba(30, 46, 48, ${0.28 - state.flightMix * 0.08})`;
  ctx.beginPath();
  ctx.ellipse(figShadowX, GROUND_Y + 25, (28 + state.flightMix * 36) * figShadowScale, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlatform(x, w, label, isFinish) {
  const topY = PLATFORM_Y;
  const deckH = 22;

  // Rear support column (vermilion painted steel)
  const drawPost = (px, isBack) => {
    const postW = 18;
    const postGrad = ctx.createLinearGradient(px - postW / 2, 0, px + postW / 2, 0);
    if (isBack) {
      postGrad.addColorStop(0, '#8f2c1a');
      postGrad.addColorStop(0.5, '#b63c24');
      postGrad.addColorStop(1, '#792213');
    } else {
      postGrad.addColorStop(0, '#a63620');
      postGrad.addColorStop(0.32, '#e85f40');
      postGrad.addColorStop(1, '#8c2817');
    }
    ctx.fillStyle = postGrad;
    ctx.fillRect(px - postW / 2, RAIL_Y - 12, postW, GROUND_Y + 12 - (RAIL_Y - 12));

    // Rounded cap bolt on top
    ctx.fillStyle = '#d8dee3';
    ctx.beginPath();
    ctx.arc(px, RAIL_Y - 12, 10, Math.PI, 0);
    ctx.fill();
  };

  // Back post
  drawPost(isFinish ? x + w - 18 : x + 18, true);

  // Diagonal structural brace
  ctx.strokeStyle = '#9c2f1b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (isFinish) {
    ctx.moveTo(x + 26, RAIL_Y + 14);
    ctx.lineTo(x + 26, topY);
  } else {
    ctx.moveTo(x + w - 26, RAIL_Y + 14);
    ctx.lineTo(x + w - 26, topY);
  }
  ctx.stroke();

  // Safety rail bars + vertical stanchion post connecting down to platform deck
  const railX = isFinish ? x + w - 18 : x + 18;
  const innerRailX = isFinish ? x + 46 : x + w - 46;
  ctx.strokeStyle = '#c44227';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(innerRailX, topY - 76);
  ctx.lineTo(innerRailX, topY + 2);
  ctx.stroke();

  ctx.strokeStyle = '#e05739';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(railX, topY - 76);
  ctx.lineTo(innerRailX, topY - 76);
  ctx.moveTo(railX, topY - 40);
  ctx.lineTo(innerRailX, topY - 40);
  ctx.stroke();

  // Platform timber slats + steel fascia
  ctx.fillStyle = '#7e5a3b';
  ctx.beginPath();
  ctx.roundRect(x, topY, w, deckH, 4);
  ctx.fill();

  ctx.fillStyle = '#aa7d53';
  ctx.fillRect(x + 4, topY, w - 8, 6);

  // Dark rubber landing pad on arrival deck
  if (isFinish) {
    ctx.fillStyle = '#1f2d38';
    ctx.fillRect(x + 8, topY - 7, w - 28, 7);
    ctx.fillStyle = '#38c78b';
    ctx.fillRect(x + 12, topY - 9, 28, 3);
  }

  // Painted steel skirt beam
  ctx.fillStyle = isFinish ? '#1c6e53' : '#243547';
  ctx.fillRect(x + 6, topY + deckH, w - 12, 26);

  // Stenciled deck number
  ctx.fillStyle = '#f4f7f9';
  ctx.font = '700 13px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, topY + deckH + 13);

  // Under-deck ladder steps
  ctx.strokeStyle = '#cbd6df';
  ctx.lineWidth = 5;
  for (let sy = topY + 72; sy < GROUND_Y - 12; sy += 38) {
    ctx.beginPath();
    ctx.moveTo(x + 24, sy);
    ctx.lineTo(x + w - 24, sy);
    ctx.stroke();
  }

  // Front post
  drawPost(isFinish ? x + 22 : x + w - 22, false);
}

function drawGantryAndRungs() {
  const beamLeft = 188;
  const beamRight = 1092;

  // Back side rail (receding depth)
  ctx.fillStyle = '#2d4154';
  ctx.fillRect(beamLeft, RAIL_Y - 18, beamRight - beamLeft, 16);

  // Brushed cylindrical steel rungs spanning back rail to front rail
  for (const r of rungs) {
    const isActive = Math.abs(r.x - state.bodyX) < 58 && state.flightMix < 0.7;

    // Perspective vertical steel bar rung
    const rungGrad = ctx.createLinearGradient(r.x - 8, 0, r.x + 8, 0);
    rungGrad.addColorStop(0, '#44576a');
    rungGrad.addColorStop(0.35, '#f2f7fb');
    rungGrad.addColorStop(0.65, '#9cb2c6');
    rungGrad.addColorStop(1, '#314252');

    // Connecting diagonal steel rung bracket showing 3D overhead perspective
    ctx.strokeStyle = rungGrad;
    ctx.lineWidth = isActive ? 13 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.x - 6, RAIL_Y - 12);
    ctx.lineTo(r.x + 6, RAIL_Y + 6);
    ctx.stroke();

    // Chalk wear smudge near center of each rung
    ctx.fillStyle = `rgba(255, 255, 255, ${r.chalk})`;
    ctx.beginPath();
    ctx.ellipse(r.x, RAIL_Y - 2, 7, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Small rung index tick on front steel beam
    ctx.fillStyle = r.index === state.activeRung ? '#ffdd9a' : 'rgba(225, 236, 247, 0.55)';
    ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(r.index + 1).padStart(2, '0'), r.x, RAIL_Y - 31);
  }

  // Front steel overhead beam
  const beamGrad = ctx.createLinearGradient(0, RAIL_Y - 10, 0, RAIL_Y + 12);
  beamGrad.addColorStop(0, '#6b8299');
  beamGrad.addColorStop(0.3, '#dce7f0');
  beamGrad.addColorStop(0.65, '#4b6075');
  beamGrad.addColorStop(1, '#263544');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.roundRect(beamLeft, RAIL_Y - 4, beamRight - beamLeft, 15, 7);
  ctx.fill();

  // Steel bolt flanges on each rung seat
  for (const r of rungs) {
    ctx.fillStyle = r.index === state.activeRung ? '#e85f40' : '#2d3f50';
    ctx.beginPath();
    ctx.arc(r.x, RAIL_Y + 3.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMomentumTrail() {
  if (state.trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(state.trail[0].x, state.trail[0].y);
  for (let i = 1; i < state.trail.length; i++) {
    ctx.lineTo(state.trail[i].x, state.trail[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawLimb(x1, y1, x2, y2, thickness, color, rimColor) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = thickness * 0.25;
    ctx.beginPath();
    ctx.moveTo(x1 - 1, y1 - 2);
    ctx.lineTo(x2 - 1, y2 - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawClimber() {
  const f = state.flightMix;
  const l = state.landMix;
  const sw = state.swingAngle;

  // Hand positions in world coordinates
  // - Hang (f=0, l=0): both hands clasped tightly on Rung 1
  // - Flight (f=1): full dynamic horizontal stretch between trailing rung & next rung!
  // - Landed (l=1): both hands hooked securely onto Rung 8 beside arrival platform
  const nearestLeadIdx = clamp(Math.ceil(state.progress * (RUNG_COUNT - 1)), 0, RUNG_COUNT - 1);
  const nearestTrailIdx = clamp(nearestLeadIdx - 1, 0, RUNG_COUNT - 1);

  const gripX = lerp(RUNG_START_X, RUNG_END_X, state.progress);
  const handHangL = { x: RUNG_START_X - 9, y: RAIL_Y + 2 };
  const handHangR = { x: RUNG_START_X + 9, y: RAIL_Y + 2 };

  // In full mid-flight, left arm trails lower-back dynamically while right arm reaches forward to the next rung
  const reachGap = RUNG_SPACING * 0.56;
  const handFlightL = { x: gripX - reachGap - 8, y: RAIL_Y + 96 + Math.sin(state.time * 4) * 3 };
  const handFlightR = { x: gripX + reachGap + 18, y: RAIL_Y + 20 - Math.cos(state.time * 4) * 3 };

  const handLandL = { x: RUNG_END_X - 10, y: RAIL_Y + 2 };
  const handLandR = { x: RUNG_END_X + 10, y: RAIL_Y + 2 };

  const handL = {
    x: lerp(lerp(handHangL.x, handFlightL.x, f), handLandL.x, l),
    y: lerp(lerp(handHangL.y, handFlightL.y, f), handLandL.y, l),
  };
  const handR = {
    x: lerp(lerp(handHangR.x, handFlightR.x, f), handLandR.x, l),
    y: lerp(lerp(handHangR.y, handFlightR.y, f), handLandR.y, l),
  };

  // Shoulder & hip geometry driven by body stretch + pendulum angle
  const shoulderHang = { x: RUNG_START_X + Math.sin(sw) * 18, y: RAIL_Y + 84 };
  const shoulderFlight = { x: gripX + 2, y: RAIL_Y + 72 };
  const shoulderLand = { x: RUNG_END_X + 10, y: RAIL_Y + 76 };

  const shoulder = {
    x: lerp(lerp(shoulderHang.x, shoulderFlight.x, f), shoulderLand.x, l),
    y: lerp(lerp(shoulderHang.y, shoulderFlight.y, f), shoulderLand.y, l),
  };

  // Torso vector rotates dramatically toward horizontal during mid-flight stretch!
  const torsoTilt = lerp(lerp(sw * 0.55, -1.04, f), 0.34, l);
  const torsoLen = 64;
  const hip = {
    x: shoulder.x + Math.sin(torsoTilt) * torsoLen,
    y: shoulder.y + Math.cos(torsoTilt) * torsoLen,
  };

  // Elbows bend realistically
  const elbowL = {
    x: lerp(shoulder.x, handL.x, 0.52) - (1 - f) * 10 - f * 4,
    y: lerp(shoulder.y, handL.y, 0.52) + (1 - f) * 8,
  };
  const elbowR = {
    x: lerp(shoulder.x, handR.x, 0.52) + (1 - f) * 10,
    y: lerp(shoulder.y, handR.y, 0.52) + (1 - f) * 6 - f * 4,
  };

  // Legs: calm slight bend hanging, sweeping full stretch trailing in flight, swinging forward at far platform
  const kneeL = {
    x: hip.x + lerp(lerp(Math.sin(sw) * 10 - 6, -42, f), 34, l),
    y: hip.y + lerp(lerp(42, 20, f), 26, l),
  };
  const footL = {
    x: kneeL.x + lerp(lerp(-4, -38, f), 28, l),
    y: kneeL.y + lerp(lerp(40, 12, f), 18, l),
  };

  const kneeR = {
    x: hip.x + lerp(lerp(Math.sin(sw) * 10 + 9, -28, f), 42, l),
    y: hip.y + lerp(lerp(40, 34, f), 16, l),
  };
  const footR = {
    x: kneeR.x + lerp(lerp(4, -32, f), 32, l),
    y: kneeR.y + lerp(lerp(42, 22, f), 24, l),
  };

  const head = {
    x: shoulder.x + lerp(lerp(2, 18, f), 12, l),
    y: shoulder.y - lerp(lerp(20, 14, f), 18, l),
  };

  // Slight airborne highlight arc & crisp speed lines during flight
  if (f > 0.25) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.44 * f})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(rungs[nearestTrailIdx].x, RAIL_Y + 6);
    ctx.quadraticCurveTo(gripX, RAIL_Y - 36, rungs[nearestLeadIdx].x, RAIL_Y + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.32 * f})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hip.x - 108, hip.y + 8);
    ctx.lineTo(hip.x - 42, hip.y + 8);
    ctx.moveTo(shoulder.x - 98, shoulder.y - 4);
    ctx.lineTo(shoulder.x - 48, shoulder.y - 4);
    ctx.stroke();
    ctx.restore();
  }

  // Far arm & far leg (shaded deeper)
  drawLimb(shoulder.x, shoulder.y, elbowL.x, elbowL.y, 13, '#b87f5a');
  drawLimb(elbowL.x, elbowL.y, handL.x, handL.y, 11, '#b87f5a');
  drawLimb(hip.x, hip.y, kneeL.x, kneeL.y, 17, '#1d2d42');
  drawLimb(kneeL.x, kneeL.y, footL.x, footL.y, 13, '#b87f5a');

  // Far sneaker
  ctx.fillStyle = '#d34a2e';
  ctx.beginPath();
  ctx.ellipse(footL.x + 5, footL.y + 2, 12, 6, f * -0.4 + l * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Torso (editorial cobalt-navy athletic jersey with crisp sunlit highlight)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#18324f';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y + 2);
  ctx.lineTo(hip.x, hip.y - 2);
  ctx.stroke();

  // Warm sunlit shoulder stripe
  ctx.strokeStyle = '#f2ede4';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 4, shoulder.y + 10);
  ctx.lineTo(lerp(shoulder.x, hip.x, 0.72) + 4, lerp(shoulder.y, hip.y, 0.72) + 4);
  ctx.stroke();

  // Shorts band
  ctx.strokeStyle = '#d34a2e';
  ctx.lineWidth = 25;
  ctx.beginPath();
  ctx.moveTo(lerp(shoulder.x, hip.x, 0.78), lerp(shoulder.y, hip.y, 0.78));
  ctx.lineTo(hip.x, hip.y + 4);
  ctx.stroke();
  ctx.restore();

  // Near leg
  drawLimb(hip.x, hip.y, kneeR.x, kneeR.y, 18, '#233b57', 'rgba(255,255,255,0.22)');
  drawLimb(kneeR.x, kneeR.y, footR.x, footR.y, 13.5, '#d49a73', 'rgba(255,244,225,0.28)');

  // Near sneaker (crisp white sole + vermilion upper)
  ctx.save();
  ctx.translate(footR.x + 5, footR.y + 2);
  ctx.rotate(f * -0.35 + l * 0.25);
  ctx.fillStyle = '#e85f40';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7f7f2';
  ctx.fillRect(-11, 3.5, 22, 3.2);
  ctx.restore();

  // Head + windswept athletic cap/ponytail
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(lerp(lerp(sw * 0.25, -0.18, f), -0.06, l));
  ctx.fillStyle = '#d49a73';
  ctx.beginPath();
  ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap
  ctx.fillStyle = '#1d1b22';
  ctx.beginPath();
  ctx.arc(-2, -3, 15.5, Math.PI * 0.85, Math.PI * 2.02);
  ctx.fill();
  // Dynamic ponytail / cap bill showing motion direction
  ctx.strokeStyle = '#1d1b22';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-24 - f * 12, -2 + f * 6, -28 - f * 16, 10 - f * 4);
  ctx.stroke();
  // Eye looking toward reach target
  ctx.fillStyle = '#182430';
  ctx.beginPath();
  ctx.arc(7, -1, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Near reaching arm
  drawLimb(shoulder.x, shoulder.y, elbowR.x, elbowR.y, 13.5, '#d49a73', 'rgba(255,244,225,0.32)');
  drawLimb(elbowR.x, elbowR.y, handR.x, handR.y, 11.5, '#d49a73', 'rgba(255,244,225,0.32)');

  // Chalked grip tape wrists + hands
  const drawHand = (h, gripping) => {
    ctx.fillStyle = '#f5f6f7';
    ctx.beginPath();
    ctx.arc(h.x, h.y + (gripping ? 6 : 2), 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d49a73';
    ctx.beginPath();
    ctx.arc(h.x, h.y, gripping ? 6.5 : 5.8, 0, Math.PI * 2);
    ctx.fill();
    if (gripping) {
      ctx.strokeStyle = '#f2f7fb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 6.5, Math.PI, 0);
      ctx.stroke();
    }
  };
  drawHand(handL, f < 0.35 || l > 0.45);
  drawHand(handR, f < 0.35 || l > 0.45);
}

function drawChalkPuffs() {
  for (const p of chalkPuffs) {
    const t = p.life / p.maxLife;
    const alpha = (1 - t) * 0.34;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw() {
  ctx.save();
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.clearRect(0, 0, state.vw, state.vh);

  ctx.translate(state.ox, state.oy);
  ctx.scale(state.scale, state.scale);

  drawSkyAndBackdrop();
  drawMomentumTrail();
  drawPlatform(72, 134, 'START · 01', false);
  drawPlatform(1074, 134, 'FINISH · 08', true);
  drawGantryAndRungs();
  drawClimber();
  drawChalkPuffs();

  ctx.restore();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  step(dt);
  draw();
  requestAnimationFrame(loop);
}

resize();
draw();
requestAnimationFrame(loop);
