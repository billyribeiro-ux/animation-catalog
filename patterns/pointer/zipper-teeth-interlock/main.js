const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const handleEl = document.getElementById('zipper-handle');
const readPct = document.getElementById('read-pct');
const readTeeth = document.getElementById('read-teeth');
const readState = document.getElementById('read-state');
const resetBtn = document.getElementById('reset-btn');
const dots = [
  document.getElementById('dot-0'),
  document.getElementById('dot-1'),
  document.getElementById('dot-2'),
  document.getElementById('dot-3'),
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const WORLD_W = 1280;
const WORLD_H = 720;
const SEAM_Y = 392;
const RAIL_START_X = 148;
const RAIL_END_X = 1098;
const TOOTH_COUNT = 46;
const TOOTH_PITCH = (RAIL_END_X - RAIL_START_X) / (TOOTH_COUNT - 1);
const INITIAL_X = 296; // ~15% closed on load

const ticks = [];

const state = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  dpr: 1,
  scale: 1,
  ox: 0,
  oy: 0,
  time: 0,
  dragging: false,
  dragOffsetX: 0,
  sliderX: INITIAL_X,
  targetX: INITIAL_X,
  prevSliderX: INITIAL_X,
  sliderVel: 0,
  prevVel: 0,
  flagAngle: 0.04,
  flagVel: 0,
  lastToothIdx: Math.floor((INITIAL_X - RAIL_START_X) / TOOTH_PITCH),
  chkPulse: 0,
  jammed: false,
  jamAtX: 0,
  jamIdx: -1,
  jamClearedAt: 0,
  mode: 'open', // 'open' | 'chk' | 'jam' | 'sealed'
};

// Offscreen ripstop weave pattern created once
const ripstopCanvas = document.createElement('canvas');
ripstopCanvas.width = 64;
ripstopCanvas.height = 64;
const rctx = ripstopCanvas.getContext('2d');
rctx.fillStyle = '#263630';
rctx.fillRect(0, 0, 64, 64);
rctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
rctx.lineWidth = 1;
for (let i = 0; i < 64; i += 4) {
  rctx.beginPath();
  rctx.moveTo(i, 0);
  rctx.lineTo(i, 64);
  rctx.stroke();
  rctx.beginPath();
  rctx.moveTo(0, i);
  rctx.lineTo(64, i);
  rctx.stroke();
}
// Ripstop reinforcement grid
rctx.strokeStyle = 'rgba(218, 229, 220, 0.065)';
rctx.lineWidth = 1.2;
rctx.strokeRect(0.5, 0.5, 31, 31);
rctx.strokeRect(32.5, 32.5, 31, 31);
let ripstopPattern = null;

// Offscreen quilted lining pattern created once
const quiltCanvas = document.createElement('canvas');
quiltCanvas.width = 72;
quiltCanvas.height = 72;
const qctx = quiltCanvas.getContext('2d');
qctx.fillStyle = '#8d432b';
qctx.fillRect(0, 0, 72, 72);
qctx.strokeStyle = 'rgba(42, 14, 8, 0.34)';
qctx.lineWidth = 2;
qctx.beginPath();
qctx.moveTo(0, 36);
qctx.lineTo(36, 0);
qctx.lineTo(72, 36);
qctx.lineTo(36, 72);
qctx.closePath();
qctx.stroke();
qctx.strokeStyle = 'rgba(245, 198, 152, 0.14)';
qctx.lineWidth = 1;
qctx.beginPath();
qctx.moveTo(1, 36);
qctx.lineTo(36, 1);
qctx.lineTo(71, 36);
qctx.stroke();
let quiltPattern = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function toWorldX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return (clientX - rect.left - state.ox) / state.scale;
}

function syncHandlePosition() {
  const w = 132 * state.scale;
  const h = 160 * state.scale;
  handleEl.style.left = `${state.ox + state.sliderX * state.scale - w * 0.5}px`;
  handleEl.style.top = `${state.oy + (SEAM_Y - 12) * state.scale - h * 0.34}px`;
  handleEl.style.width = `${w}px`;
  handleEl.style.height = `${h}px`;
  const pct = Math.round(((state.sliderX - RAIL_START_X) / (RAIL_END_X - RAIL_START_X)) * 100);
  handleEl.setAttribute('aria-valuenow', String(clamp(pct, 0, 100)));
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
  ripstopPattern = ctx.createPattern(ripstopCanvas, 'repeat');
  quiltPattern = ctx.createPattern(quiltCanvas, 'repeat');
  syncHandlePosition();
}

function resetZipper() {
  state.dragging = false;
  state.targetX = INITIAL_X;
  state.sliderX = INITIAL_X;
  state.prevSliderX = INITIAL_X;
  state.sliderVel = 0;
  state.flagAngle = 0.04;
  state.flagVel = 0;
  state.jammed = false;
  state.jamIdx = -1;
  state.chkPulse = 0;
  ticks.length = 0;
  syncHandlePosition();
  updateHud();
}

function spawnTick(x, up) {
  if (reducedMotion) return;
  ticks.push({
    x,
    y: SEAM_Y + (up ? -14 : 14),
    vy: up ? -48 : 48,
    life: 0,
    maxLife: 0.38,
    label: up ? 'ch' : 'chk',
  });
  if (ticks.length > 10) ticks.shift();
}

function updateHud() {
  const closed = clamp((state.sliderX - RAIL_START_X) / (RAIL_END_X - RAIL_START_X), 0, 1);
  const toothIdx = clamp(Math.floor(closed * TOOTH_COUNT), 0, TOOTH_COUNT);
  readPct.textContent = `${Math.round(closed * 100)}%`;
  readTeeth.textContent = `${String(toothIdx).padStart(2, '0')} / ${TOOTH_COUNT}`;

  const activeBeat = toothIdx % 4;
  dots.forEach((d, i) => d.classList.toggle('active', i === activeBeat && closed > 0.02));

  readState.className = 'state-pill';
  if (state.jammed) {
    readState.textContent = 'Jam · Back-Rake';
    readState.classList.add('jam');
  } else if (closed > 0.86) {
    readState.textContent = 'Sealed';
    readState.classList.add('sealed');
  } else if (state.chkPulse > 0.1 || Math.abs(state.sliderVel) > 25) {
    readState.textContent = 'Ch-Chk';
    readState.classList.add('chk');
  } else {
    readState.textContent = 'Open';
  }
}

function onPointerDown(e) {
  state.dragging = true;
  const wx = toWorldX(e.clientX);
  state.dragOffsetX = state.sliderX - wx;
  if (Math.abs(state.dragOffsetX) > 90) {
    state.dragOffsetX = 0;
    state.targetX = clamp(wx, RAIL_START_X + 20, RAIL_END_X - 24);
  }
  if (stage.setPointerCapture) {
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {}
  }
}

function onPointerMove(e) {
  if (!state.dragging) return;
  const wx = toWorldX(e.clientX);
  let nextX = clamp(wx + state.dragOffsetX, RAIL_START_X + 20, RAIL_END_X - 24);

  if (state.jammed) {
    // Allow dragging backward (left) freely to back-rake and re-seat crooked teeth
    if (nextX < state.jamAtX - 30) {
      state.jammed = false;
      state.jamIdx = -1;
      state.jamClearedAt = state.time;
      spawnTick(state.sliderX - 18, false);
    } else {
      nextX = Math.min(nextX, state.jamAtX + 6);
    }
  } else {
    // Detect sharp uneven jerk (well above steady drag speed) to snag teeth realistically
    const jump = Math.abs(nextX - state.targetX);
    if (
      jump > 95 &&
      state.time - state.jamClearedAt > 1.2 &&
      nextX > RAIL_START_X + 180 &&
      nextX < RAIL_END_X - 150
    ) {
      state.jammed = true;
      state.jamAtX = nextX;
      state.jamIdx = Math.floor((nextX - RAIL_START_X) / TOOTH_PITCH);
    }
  }

  state.targetX = nextX;
}

function onPointerUp() {
  state.dragging = false;
}

function onKeyDown(e) {
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    state.jammed = false;
    state.targetX = clamp(state.targetX + TOOTH_PITCH * 2, RAIL_START_X + 20, RAIL_END_X - 24);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    state.jammed = false;
    state.targetX = clamp(state.targetX - TOOTH_PITCH * 2, RAIL_START_X + 20, RAIL_END_X - 24);
  } else if (e.key === 'Home') {
    e.preventDefault();
    resetZipper();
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
resetBtn.addEventListener('click', resetZipper);
window.addEventListener('resize', resize);

function seamGapAt(x) {
  // Behind slider: flush closed seam (gap = 0).
  // Ahead of slider: smooth graceful V-opening flowing seamlessly off the right edge.
  const ahead = x - (state.sliderX + 24);
  if (ahead <= 0) return 0;
  return Math.min(188, (ahead / 650) ** 0.96 * 138);
}

function step(dt) {
  state.time += dt;

  state.prevSliderX = state.sliderX;
  state.prevVel = state.sliderVel;

  // Responsive slider follow
  const follow = reducedMotion ? 1 : clamp(dt * 12, 0, 1);
  state.sliderX = lerp(state.sliderX, state.targetX, follow);
  state.sliderVel = (state.sliderX - state.prevSliderX) / dt;
  const accel = (state.sliderVel - state.prevVel) / dt;

  // Pendulum swing for slider pull flag!
  // Dragging right throws the hanging flag sharply back LEFT (positive angle).
  const dragLag = state.dragging && state.sliderX < RAIL_END_X - 80 ? 0.42 : 0;
  const targetKick = clamp(-state.sliderVel * 0.0022 - accel * 0.00012 + dragLag, -1.1, 1.1);
  const idleBreath = reducedMotion ? 0 : Math.sin(state.time * 1.8) * 0.025;
  const springAcc = (targetKick + idleBreath - state.flagAngle) * 26 - state.flagVel * 3.8;
  state.flagVel += springAcc * dt;
  state.flagAngle = clamp(state.flagAngle + state.flagVel * dt, -1.18, 1.18);

  // Pairwise tooth interlock pulse & micro ch-chk rhythm ticks
  const toothIdx = Math.floor((state.sliderX - RAIL_START_X) / TOOTH_PITCH);
  if (toothIdx !== state.lastToothIdx) {
    state.chkPulse = 1;
    spawnTick(state.sliderX - 10, toothIdx % 2 === 0);
    state.lastToothIdx = toothIdx;
  } else {
    state.chkPulse = Math.max(0, state.chkPulse - dt * 2.4);
  }

  // Update rhythm ticks
  for (let i = ticks.length - 1; i >= 0; i--) {
    const tk = ticks[i];
    tk.life += dt;
    tk.y += tk.vy * dt * 0.65;
    if (tk.life >= tk.maxLife) ticks.splice(i, 1);
  }

  syncHandlePosition();
  updateHud();
}

function drawInnerLining() {
  // Warm quilted lining revealed inside the open V-mouth on the right
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(state.sliderX, SEAM_Y);
  for (let x = state.sliderX; x <= WORLD_W + 240; x += 24) {
    ctx.lineTo(x, SEAM_Y - seamGapAt(x) - 18);
  }
  for (let x = WORLD_W + 240; x >= state.sliderX; x -= 24) {
    ctx.lineTo(x, SEAM_Y + seamGapAt(x) + 18);
  }
  ctx.closePath();
  ctx.fillStyle = quiltPattern || '#8d432b';
  ctx.fill();

  // Deep interior contact shadow beneath raised jacket edges
  const innerShade = ctx.createLinearGradient(0, SEAM_Y - 140, 0, SEAM_Y + 140);
  innerShade.addColorStop(0, 'rgba(18, 8, 5, 0.56)');
  innerShade.addColorStop(0.28, 'rgba(18, 8, 5, 0.08)');
  innerShade.addColorStop(0.5, 'rgba(255, 224, 186, 0.06)');
  innerShade.addColorStop(0.72, 'rgba(18, 8, 5, 0.08)');
  innerShade.addColorStop(1, 'rgba(18, 8, 5, 0.56)');
  ctx.fillStyle = innerShade;
  ctx.fill();
  ctx.restore();
}

function drawJacketPanels() {
  const drawHalf = (sign) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-400, sign < 0 ? -360 : WORLD_H + 360);
    ctx.lineTo(WORLD_W + 400, sign < 0 ? -360 : WORLD_H + 360);
    for (let x = WORLD_W + 400; x >= -400; x -= 20) {
      const gap = seamGapAt(x);
      ctx.lineTo(x, SEAM_Y + sign * (gap + 34));
    }
    ctx.closePath();

    // Soft cast drop shadow from jacket panel onto lining
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = sign < 0 ? 6 : -6;
    ctx.fillStyle = ripstopPattern || '#263630';
    ctx.fill();
    ctx.restore();

    // Soft directional daylight gradient on fabric
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-400, sign < 0 ? -360 : WORLD_H + 360);
    ctx.lineTo(WORLD_W + 400, sign < 0 ? -360 : WORLD_H + 360);
    for (let x = WORLD_W + 400; x >= -400; x -= 20) {
      const gap = seamGapAt(x);
      ctx.lineTo(x, SEAM_Y + sign * (gap + 34));
    }
    ctx.closePath();
    const sheen = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    if (sign < 0) {
      sheen.addColorStop(0, 'rgba(10, 16, 14, 0.48)');
      sheen.addColorStop(0.7, 'rgba(255, 255, 255, 0.06)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    } else {
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
      sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.05)');
      sheen.addColorStop(1, 'rgba(8, 12, 10, 0.56)');
    }
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.restore();

    // Woven matte-black grosgrain zipper tape backing strip flowing cleanly past both ends
    ctx.save();
    ctx.strokeStyle = '#191d1e';
    ctx.lineWidth = 34;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let x = RAIL_START_X - 180; x <= WORLD_W + 220; x += 14) {
      const y = SEAM_Y + sign * (seamGapAt(x) + 19);
      if (x === RAIL_START_X - 180) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Subtle fabric fold edge shadow
    ctx.strokeStyle = sign < 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -200; x <= WORLD_W + 200; x += 16) {
      const y = SEAM_Y + sign * (seamGapAt(x) + 34);
      if (x === -200) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Warm ochre twin-needle topstitching along jacket seam
    for (const offset of [46, 56]) {
      ctx.strokeStyle = '#d9a457';
      ctx.lineWidth = 2.1;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      for (let x = RAIL_START_X - 180; x <= WORLD_W + 180; x += 16) {
        const y = SEAM_Y + sign * (seamGapAt(x) + offset);
        if (x === RAIL_START_X - 180) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  };

  drawHalf(-1);
  drawHalf(1);
}

function drawEndStops() {
  // Left retainer box / bottom pin housing
  const bx = RAIL_START_X - 36;
  const boxGrad = ctx.createLinearGradient(bx, SEAM_Y - 22, bx, SEAM_Y + 22);
  boxGrad.addColorStop(0, '#5a6066');
  boxGrad.addColorStop(0.45, '#2b2f33');
  boxGrad.addColorStop(1, '#121517');
  ctx.fillStyle = boxGrad;
  ctx.beginPath();
  ctx.roundRect(bx, SEAM_Y - 21, 32, 42, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Right twin U-shaped metal top stops mounted on the parted tapes
  for (const sign of [-1, 1]) {
    const sy = SEAM_Y + sign * (seamGapAt(RAIL_END_X) + 12);
    ctx.fillStyle = '#aeb6be';
    ctx.beginPath();
    ctx.roundRect(RAIL_END_X + 6, sy - 7, 14, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#33383c';
    ctx.fillRect(RAIL_END_X + 9, sy - 4, 8, 8);
  }
}

function drawNylonCoilTeeth() {
  for (let i = 0; i < TOOTH_COUNT; i++) {
    const tx = RAIL_START_X + i * TOOTH_PITCH;
    const isClosed = tx < state.sliderX - 2;
    const gap = seamGapAt(tx);
    const isCrooked = state.jammed && Math.abs(i - state.jamIdx) <= 1;

    // Pairwise interlocking top & bottom nylon spiral coil loops
    for (const side of [-1, 1]) {
      const stagger = side === 1 ? TOOTH_PITCH * 0.48 : 0;
      const x = tx + stagger;
      if (x > RAIL_END_X + 4) continue;

      const baseY = isClosed ? SEAM_Y + side * 4.5 : SEAM_Y + side * (gap + 9.5);
      const tilt = isCrooked ? (side * 0.44 + (i % 2 === 0 ? 0.14 : -0.14)) : (isClosed ? side * 0.08 : side * -0.16);

      ctx.save();
      ctx.translate(x, baseY);
      ctx.rotate(tilt);

      // Coil shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.roundRect(-5.2, -9.2, 10.4, 18.4, 5);
      ctx.fill();

      // Brushed pewter-nylon spiral loop body
      const tg = ctx.createLinearGradient(-5, -9, 5, 9);
      if (isCrooked) {
        tg.addColorStop(0, '#f2a278');
        tg.addColorStop(0.48, '#c8603a');
        tg.addColorStop(1, '#682b16');
      } else {
        tg.addColorStop(0, '#eef2f6');
        tg.addColorStop(0.38, '#a6b0ba');
        tg.addColorStop(0.75, '#59636e');
        tg.addColorStop(1, '#cbd2d9');
      }
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(-4.8, -10.5, 9.6, 21, 4.8);
      ctx.fill();

      // Fine rounded crest sheen
      ctx.strokeStyle = isCrooked ? 'rgba(255, 224, 192, 0.65)' : 'rgba(255, 255, 255, 0.56)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-2, -7.5);
      ctx.lineTo(-2, 7.5);
      ctx.stroke();

      // Binding monofilament stitch tacking coil to grosgrain tape
      ctx.strokeStyle = '#333a3d';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-4.8, side * 5);
      ctx.lineTo(4.8, side * 5);
      ctx.stroke();

      ctx.restore();
    }

    // Highlight stress indicator right at jammed tooth pair
    if (isCrooked) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 112, 68, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(tx + 4, SEAM_Y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawRhythmTicks() {
  for (const tk of ticks) {
    const t = tk.life / tk.maxLife;
    const alpha = (1 - t) * 0.9;
    ctx.save();
    ctx.fillStyle = `rgba(223, 168, 88, ${alpha})`;
    ctx.font = '700 12px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tk.label, tk.x, tk.y);
    ctx.restore();
  }

  // Subtle acoustic mating arc right at slider throat while actively dragging/moving
  const movingPulse = Math.max(state.chkPulse, state.dragging && state.sliderX < RAIL_END_X - 80 ? 0.65 : 0);
  if (movingPulse > 0.08 && !state.jammed) {
    ctx.save();
    ctx.strokeStyle = `rgba(223, 168, 88, ${movingPulse * 0.78})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(state.sliderX - 24, SEAM_Y, 14 + (1 - movingPulse) * 14, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();
    ctx.strokeStyle = `rgba(223, 168, 88, ${movingPulse * 0.42})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(state.sliderX - 24, SEAM_Y, 24 + (1 - movingPulse) * 16, Math.PI * 0.68, Math.PI * 1.32);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSliderAndPullFlag() {
  const sx = state.sliderX;
  const sy = SEAM_Y;

  ctx.save();
  ctx.translate(sx, sy);

  // Drop shadow of heavy anodized slider housing
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.roundRect(-36, -24, 76, 56, 11);
  ctx.fill();

  // Contoured matte-black zinc slider shield (classic tapered diamond-front housing)
  ctx.beginPath();
  ctx.moveTo(-34, -18);
  ctx.lineTo(14, -28);
  ctx.quadraticCurveTo(36, -24, 36, -6);
  ctx.lineTo(36, 6);
  ctx.quadraticCurveTo(36, 24, 14, 28);
  ctx.lineTo(-34, 18);
  ctx.quadraticCurveTo(-40, 0, -34, -18);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-34, -28, 36, 28);
  bodyGrad.addColorStop(0, '#5a6168');
  bodyGrad.addColorStop(0.26, '#2a2f34');
  bodyGrad.addColorStop(0.68, '#171a1d');
  bodyGrad.addColorStop(1, '#394047');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Recessed machined top bevel
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.roundRect(-24, -13, 46, 26, 6);
  ctx.fill();

  // Brass pivot crown bridge holding the swinging pull flag
  const bridgeGrad = ctx.createLinearGradient(-12, -8, 12, 8);
  bridgeGrad.addColorStop(0, '#f3d48c');
  bridgeGrad.addColorStop(0.55, '#c5903c');
  bridgeGrad.addColorStop(1, '#6f4c1a');
  ctx.fillStyle = bridgeGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -7, 20, 14, 4);
  ctx.fill();

  // Hinged swinging pull tab (flag) rotating around pivot (0, 2)
  ctx.save();
  ctx.translate(0, 2);
  ctx.rotate(state.flagAngle);

  // Pull flag soft cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-11, 14, 28, 72, 9);
  ctx.fill();

  // Brass swivel loop ring
  ctx.strokeStyle = '#d8a852';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-7, 2, 14, 18, 5);
  ctx.stroke();

  // Brushed antique-brass pull plate
  const flagGrad = ctx.createLinearGradient(-13, 14, 13, 82);
  flagGrad.addColorStop(0, '#f5d996');
  flagGrad.addColorStop(0.45, '#c9933c');
  flagGrad.addColorStop(1, '#7a5219');
  ctx.fillStyle = flagGrad;
  ctx.beginPath();
  ctx.roundRect(-13, 14, 26, 62, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 245, 214, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Embossed grip grooves on pull tab
  ctx.strokeStyle = 'rgba(54, 34, 8, 0.45)';
  ctx.lineWidth = 2;
  for (const gy of [28, 36, 44]) {
    ctx.beginPath();
    ctx.moveTo(-8, gy);
    ctx.lineTo(8, gy);
    ctx.stroke();
  }

  // Woven lanyard cord loop & tipped dark-rubber toggle at bottom of flag
  ctx.strokeStyle = '#1b1d1e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-4, 72);
  ctx.lineTo(-4, 92);
  ctx.moveTo(4, 72);
  ctx.lineTo(4, 92);
  ctx.stroke();

  ctx.fillStyle = '#cc5a36';
  ctx.beginPath();
  ctx.roundRect(-8.5, 90, 17, 26, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 198, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function draw() {
  ctx.save();
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.clearRect(0, 0, state.vw, state.vh);

  ctx.fillStyle = '#24332d';
  ctx.fillRect(0, 0, state.vw, state.vh);

  ctx.translate(state.ox, state.oy);
  ctx.scale(state.scale, state.scale);

  drawInnerLining();
  drawJacketPanels();
  drawEndStops();
  drawNylonCoilTeeth();
  drawRhythmTicks();
  drawSliderAndPullFlag();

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
