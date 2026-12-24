const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const aquiferTarget = document.getElementById('aquifer-target');
const readAngle = document.getElementById('read-angle');
const readFlow = document.getElementById('read-flow');
const readState = document.getElementById('read-state');
const resetBtn = document.getElementById('reset-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const WORLD_W = 1280;
const WORLD_H = 720;

// Deterministic hidden aquifers on initial meadow survey plan
const aquifers = [
  { x: 745, y: 405, radius: 138, coreRadius: 56, strength: 1.0, dug: false, digTime: 0, flowRate: 4.8 },
  { x: 350, y: 545, radius: 98, coreRadius: 42, strength: 0.72, dug: false, digTime: 0, flowRate: 2.3 },
];

const dryPegs = [];
const droplets = [];
const ripples = [];

// Pre-baked meadow tufts and wildflowers kept clear of copy, compass, and telemetry chip
const tufts = [];
for (let i = 0; i < 165; i++) {
  const s = (i * 9301 + 49297) % 233280;
  const x = ((i * 217.3 + (s % 97)) % (WORLD_W - 80)) + 40;
  const y = ((i * 139.7 + ((s * 3) % 83)) % (WORLD_H - 90)) + 45;
  if (x < 480 && y < 220) continue; // top-left headline safe zone
  if (x > 790 && y < 110) continue; // top-right telemetry chip safe zone
  if (x < 210 && y > WORLD_H - 140) continue; // compass rose safe zone
  const isFlower = i % 9 === 0;
  tufts.push({
    x,
    y,
    h: 5 + (i % 5) * 1.6,
    isFlower,
    color: i % 18 === 0 ? '#f4e285' : '#f8f8f0',
  });
}

// Stone coping angles around wellhead
const copingStones = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  return {
    a,
    rx: 15 + (i % 3) * 3,
    ry: 10 + ((i + 1) % 2) * 2,
    shade: i % 3 === 0 ? '#8c8c82' : i % 3 === 1 ? '#a3a498' : '#73766c',
  };
});

const state = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  dpr: 1,
  scale: 1,
  ox: 0,
  oy: 0,
  time: 0,
  pointerX: 390,
  pointerY: 412,
  rodX: 390,
  rodY: 412,
  crossAngle: 0, // radians per rod toward center (0 = parallel, ~0.72 = hard X cross)
  crossVel: 0,
  targetCross: 0,
  revealStrength: 0,
  // Scripted click sequence so cross -> dig -> flowing reads distinctly
  sequence: null, // { aquifer, elapsed, eruptAt }
  activeAquifer: null,
  lastDropAt: 0,
  lastRippleAt: 0,
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function toWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.ox) / state.scale,
    y: (clientY - rect.top - state.oy) / state.scale,
  };
}

function syncTargetPosition() {
  const primary = aquifers[0];
  const size = 160 * state.scale;
  aquiferTarget.style.left = `${state.ox + primary.x * state.scale - size * 0.5}px`;
  aquiferTarget.style.top = `${state.oy + primary.y * state.scale - size * 0.5}px`;
  aquiferTarget.style.width = `${size}px`;
  aquiferTarget.style.height = `${size}px`;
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
  syncTargetPosition();
}

function fieldStrengthAt(x, y) {
  let maxS = 0;
  let nearest = null;
  for (const aq of aquifers) {
    const d = Math.hypot(x - aq.x, y - aq.y);
    if (d < aq.radius * 1.35) {
      const s = clamp(1 - d / (aq.radius * 1.35), 0, 1) ** 1.35 * aq.strength;
      if (s > maxS) {
        maxS = s;
        nearest = aq;
      }
    }
  }
  return { strength: maxS, aquifer: nearest };
}

function spawnDroplet(x, y) {
  if (reducedMotion) return;
  const angle = Math.random() * Math.PI * 2;
  const speed = 42 + Math.random() * 88;
  droplets.push({
    x: x + Math.cos(angle) * 8,
    y: y + Math.sin(angle) * 8,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - (65 + Math.random() * 65),
    life: 0,
    maxLife: 0.55 + Math.random() * 0.4,
    r: 2.2 + Math.random() * 3.2,
  });
  if (droplets.length > 64) droplets.shift();
}

function spawnRipple(x, y) {
  ripples.push({ x, y, r: 16, life: 0, maxLife: 1.9 });
  if (ripples.length > 8) ripples.shift();
}

function resetSurvey() {
  state.sequence = null;
  state.activeAquifer = null;
  state.pointerX = 390;
  state.pointerY = 412;
  state.rodX = 390;
  state.rodY = 412;
  state.crossAngle = 0;
  state.crossVel = 0;
  state.targetCross = 0;
  state.revealStrength = 0;
  dryPegs.length = 0;
  droplets.length = 0;
  ripples.length = 0;
  for (const aq of aquifers) {
    aq.dug = false;
    aq.digTime = 0;
  }
  updateHud();
}

function triggerClickAt(wx, wy) {
  state.pointerX = wx;
  state.pointerY = wy;

  let hit = null;
  for (const aq of aquifers) {
    if (Math.hypot(wx - aq.x, wy - aq.y) <= aq.radius * 0.95) {
      hit = aq;
      break;
    }
  }

  if (hit) {
    if (hit.dug) {
      // Splash boost when clicking an already flowing well
      for (let i = 0; i < 12; i++) spawnDroplet(hit.x, hit.y);
      spawnRipple(hit.x, hit.y);
      return;
    }
    state.activeAquifer = hit;
    state.pointerX = hit.x;
    state.pointerY = hit.y;
    // Dramatic theatrical cross-then-erupt beat (~1.2s cross hold, then shaft opens & erupts)
    state.sequence = { aquifer: hit, elapsed: 0, eruptAt: 1.2 };
  } else {
    dryPegs.push({ x: wx, y: wy, t: 0 });
    if (dryPegs.length > 6) dryPegs.shift();
  }
}

function updateHud() {
  const deg = Math.abs((state.crossAngle * 2 * 180) / Math.PI);
  readAngle.textContent = `${deg.toFixed(1)}°`;

  const totalFlow = aquifers.reduce((sum, aq) => (aq.dug ? sum + aq.flowRate * clamp(aq.digTime * 1.4, 0, 1) : sum), 0);
  readFlow.textContent = `${totalFlow.toFixed(1)} L/s`;

  readState.className = 'state-pill';
  if (totalFlow > 0.4) {
    readState.textContent = 'Flowing';
    readState.classList.add('flow');
  } else if (deg > 28) {
    readState.textContent = 'Crossed';
    readState.classList.add('cross');
  } else {
    readState.textContent = 'Parallel';
  }
}

aquiferTarget.addEventListener('click', (e) => {
  e.stopPropagation();
  const aq = aquifers[0];
  triggerClickAt(aq.x, aq.y);
});

stage.addEventListener('pointermove', (e) => {
  if (state.sequence) return;
  const p = toWorld(e.clientX, e.clientY);
  state.pointerX = clamp(p.x, 80, WORLD_W - 80);
  state.pointerY = clamp(p.y, 120, WORLD_H - 80);
});

stage.addEventListener('click', (e) => {
  if (e.target === resetBtn || e.target === aquiferTarget) return;
  const p = toWorld(e.clientX, e.clientY);
  triggerClickAt(p.x, p.y);
});

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetSurvey();
});

window.addEventListener('resize', resize);

function step(dt) {
  state.time += dt;

  if (state.sequence) {
    state.sequence.elapsed += dt;
    const aq = state.sequence.aquifer;
    const el = state.sequence.elapsed;

    if (el < state.sequence.eruptAt) {
      // Phase 1: rods lock centered above hidden water, crossed hard in unmistakable X
      state.rodX = lerp(state.rodX, aq.x - 10, clamp(dt * 8.5, 0, 1));
      state.rodY = lerp(state.rodY, aq.y, clamp(dt * 8.5, 0, 1));
      state.targetCross = 0.72; // ~82° total cross angle
      state.revealStrength = lerp(state.revealStrength, 1, clamp(dt * 6, 0, 1));
    } else {
      // Phase 2: well opens & erupts; rods ease politely back & open slightly to showcase spring
      if (!aq.dug) {
        aq.dug = true;
        aq.digTime = 0;
        spawnRipple(aq.x, aq.y);
        for (let i = 0; i < 18; i++) spawnDroplet(aq.x, aq.y);
      }
      state.rodX = lerp(state.rodX, aq.x - 210, clamp(dt * 4.5, 0, 1));
      state.rodY = lerp(state.rodY, aq.y + 42, clamp(dt * 4.5, 0, 1));
      state.targetCross = 0.14;
      state.revealStrength = lerp(state.revealStrength, 0.75, clamp(dt * 3, 0, 1));
      if (aq.digTime > 2.2) {
        state.sequence = null;
      }
    }
  } else {
    state.rodX = lerp(state.rodX, state.pointerX, clamp(dt * 9, 0, 1));
    state.rodY = lerp(state.rodY, state.pointerY, clamp(dt * 9, 0, 1));
    const { strength, aquifer } = fieldStrengthAt(state.rodX, state.rodY);
    state.activeAquifer = aquifer;
    // Slight honest rod ease when standing right beside an already-dug flowing well
    const crossScale = aquifer && aquifer.dug ? 0.42 : 1;
    state.targetCross = strength * 0.74 * crossScale;
    state.revealStrength = lerp(state.revealStrength, strength * 0.9, clamp(dt * 4, 0, 1));
  }

  // Honest underdamped brass rod whip physics
  const wobble = reducedMotion ? 0 : Math.sin(state.time * 2.1) * 0.012;
  const springAcc = (state.targetCross + wobble - state.crossAngle) * 42 - state.crossVel * 6.5;
  state.crossVel += springAcc * dt;
  state.crossAngle = clamp(state.crossAngle + state.crossVel * dt, -0.08, 0.88);

  // Update dug springs & particles
  for (const aq of aquifers) {
    if (aq.dug) {
      aq.digTime += dt;
      if (state.time - state.lastDropAt > 0.055) {
        spawnDroplet(aq.x, aq.y);
        spawnDroplet(aq.x, aq.y);
        state.lastDropAt = state.time;
      }
      if (state.time - state.lastRippleAt > 0.55) {
        spawnRipple(aq.x, aq.y);
        state.lastRippleAt = state.time;
      }
    }
  }

  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.life += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 240 * dt;
    if (d.life >= d.maxLife) droplets.splice(i, 1);
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.life += dt;
    rp.r += 48 * dt;
    if (rp.life >= rp.maxLife) ripples.splice(i, 1);
  }

  for (const peg of dryPegs) peg.t += dt;

  updateHud();
}

function drawMeadowPlan() {
  // Warm parchment-sage daylight meadow wash
  const bg = ctx.createRadialGradient(WORLD_W * 0.48, WORLD_H * 0.45, 60, WORLD_W * 0.5, WORLD_H * 0.5, 920);
  bg.addColorStop(0, '#dde4cf');
  bg.addColorStop(0.68, '#cfd8be');
  bg.addColorStop(1, '#bcc8a9');
  ctx.fillStyle = bg;
  ctx.fillRect(-1000, -500, WORLD_W + 2000, WORLD_H + 1000);

  // Subtle lush deeper-sage grass hint over hidden groundwater bands (folklore clue)
  for (const aq of aquifers) {
    const g = ctx.createRadialGradient(aq.x, aq.y, 12, aq.x, aq.y, aq.radius * 1.15);
    g.addColorStop(0, 'rgba(98, 134, 96, 0.24)');
    g.addColorStop(0.6, 'rgba(108, 140, 102, 0.12)');
    g.addColorStop(1, 'rgba(108, 140, 102, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, aq.radius * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drafted topographic elevation contours dipping toward main aquifer
  ctx.save();
  ctx.strokeStyle = 'rgba(108, 122, 89, 0.34)';
  ctx.lineWidth = 1.25;
  const cx = aquifers[0].x;
  const cy = aquifers[0].y;
  for (let ring = 1; ring <= 8; ring++) {
    ctx.beginPath();
    const rx = 110 + ring * 82;
    const ry = 76 + ring * 58;
    for (let a = 0; a <= Math.PI * 2 + 0.08; a += 0.12) {
      const wob = Math.sin(a * 3 + ring * 0.7) * 18 + Math.cos(a * 2 - ring * 0.4) * 14;
      const px = cx + Math.cos(a) * (rx + wob);
      const py = cy + Math.sin(a) * (ry + wob * 0.65);
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Subtle surveyor's cross-tick grid across parchment plan
  ctx.strokeStyle = 'rgba(54, 68, 48, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = 160; gx < WORLD_W; gx += 160) {
    for (let gy = 160; gy < WORLD_H; gy += 160) {
      ctx.beginPath();
      ctx.moveTo(gx - 5, gy);
      ctx.lineTo(gx + 5, gy);
      ctx.moveTo(gx, gy - 5);
      ctx.lineTo(gx, gy + 5);
      ctx.stroke();
    }
  }

  // Hairline meadow drafting border
  ctx.strokeStyle = 'rgba(46, 60, 42, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, WORLD_W - 40, WORLD_H - 40);

  // Grass tufts & subtle field daisies
  for (const t of tufts) {
    ctx.strokeStyle = 'rgba(84, 108, 72, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x - 2, t.y - t.h);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + 2.5, t.y - t.h * 0.85);
    ctx.stroke();
    if (t.isFlower) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(t.x + 1, t.y - t.h - 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Weathered fieldstone wall fragment at lower right margin
  ctx.save();
  ctx.translate(WORLD_W - 220, WORLD_H - 54);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#9fa092' : '#898b7e';
    ctx.beginPath();
    ctx.roundRect(i * 25, (i % 2) * 3, 22, 14, 5);
    ctx.fill();
  }
  ctx.restore();

  // Compass rose bottom-left
  ctx.save();
  ctx.translate(78, WORLD_H - 76);
  ctx.strokeStyle = 'rgba(30, 40, 29, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e281d';
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(5, 0);
  ctx.lineTo(-5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e281d';
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 24);
  ctx.stroke();
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -34);
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(30, 40, 29, 0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('0 — 10 m', 38, 4);
  ctx.restore();
}

function drawAquiferVeins() {
  for (const aq of aquifers) {
    const isTargeting = state.activeAquifer === aq || (state.sequence && state.sequence.aquifer === aq);
    const alpha = aq.dug ? 0.58 : isTargeting ? state.revealStrength * 0.85 : 0;
    if (alpha <= 0.02) continue;

    ctx.save();
    // Subterranean shimmering groundwater vein contours
    const pulse = reducedMotion ? 0 : Math.sin(state.time * 3.4) * 5;
    const waterGlow = ctx.createRadialGradient(aq.x, aq.y, 12, aq.x, aq.y, aq.radius * 0.96 + pulse);
    waterGlow.addColorStop(0, `rgba(29, 134, 184, ${alpha * 0.42})`);
    waterGlow.addColorStop(0.55, `rgba(60, 168, 212, ${alpha * 0.22})`);
    waterGlow.addColorStop(1, 'rgba(60, 168, 212, 0)');
    ctx.fillStyle = waterGlow;
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, aq.radius * 0.96 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Dashed survey groundwater contour lines
    ctx.strokeStyle = `rgba(24, 117, 158, ${alpha * 0.72})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, aq.coreRadius + 16 + pulse * 0.6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(24, 117, 158, ${alpha * 0.42})`;
    ctx.beginPath();
    ctx.ellipse(aq.x, aq.y, aq.radius * 0.78, aq.radius * 0.52, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Groundwater elevation label while crossing
    if (!aq.dug && alpha > 0.35) {
      ctx.fillStyle = `rgba(20, 92, 128, ${alpha})`;
      ctx.font = '700 10.5px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AQUIFER · −4.2 m', aq.x, aq.y + aq.coreRadius + 38);
    }

    // Chalk stake mark sketched right before eruption
    if (state.sequence && state.sequence.aquifer === aq && state.sequence.elapsed > 0.45 && !aq.dug) {
      const k = smoothstep(0.45, 1.15, state.sequence.elapsed);
      ctx.strokeStyle = `rgba(163, 116, 34, ${k * 0.9})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(aq.x, aq.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDryPegs() {
  for (const peg of dryPegs) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 82, 54, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(peg.x - 6, peg.y - 6);
    ctx.lineTo(peg.x + 6, peg.y + 6);
    ctx.moveTo(peg.x + 6, peg.y - 6);
    ctx.lineTo(peg.x - 6, peg.y + 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(72, 56, 38, 0.72)';
    ctx.font = '700 9.5px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRY', peg.x, peg.y + 18);
    ctx.restore();
  }
}

function drawFlowingWells() {
  for (const aq of aquifers) {
    if (!aq.dug) continue;
    const grow = clamp(aq.digTime * 2.1, 0, 1);
    const ease = 1 - (1 - grow) ** 3;
    const wellR = aq.coreRadius * ease;

    ctx.save();
    // Damp darkened emerald earth halo soaking around the flowing wellhead
    const damp = ctx.createRadialGradient(aq.x, aq.y, wellR * 0.6, aq.x, aq.y, wellR * 2.25);
    damp.addColorStop(0, 'rgba(66, 98, 66, 0.56)');
    damp.addColorStop(0.55, 'rgba(84, 118, 76, 0.24)');
    damp.addColorStop(1, 'rgba(84, 118, 76, 0)');
    ctx.fillStyle = damp;
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, wellR * 2.25, 0, Math.PI * 2);
    ctx.fill();

    // Clear organic meandering spring brook trickling downhill toward bottom-right
    const rillLen = clamp((aq.digTime - 0.08) * 1.4, 0, 1);
    if (rillLen > 0.02) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(aq.x + wellR * 0.45, aq.y + wellR * 0.45);
      ctx.bezierCurveTo(
        aq.x + 125,
        aq.y + 62,
        aq.x + 178,
        aq.y + 158,
        aq.x + 360 * rillLen,
        aq.y + 235 * rillLen
      );
      // Damp mossy bank border
      ctx.strokeStyle = 'rgba(72, 108, 72, 0.38)';
      ctx.lineWidth = 26 * rillLen;
      ctx.stroke();
      // Main translucent cerulean brook water
      ctx.strokeStyle = 'rgba(34, 134, 180, 0.78)';
      ctx.lineWidth = 15 * rillLen;
      ctx.stroke();
      // Delicate shimmering surface ripple ribbon
      ctx.strokeStyle = 'rgba(218, 246, 255, 0.64)';
      ctx.lineWidth = 3.2 * rillLen;
      ctx.setLineDash([14, 22]);
      ctx.lineDashOffset = -state.time * 42;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Clear cerulean spring pool
    const poolGrad = ctx.createRadialGradient(aq.x - 10, aq.y - 10, 6, aq.x, aq.y, wellR);
    poolGrad.addColorStop(0, '#c8f2fc');
    poolGrad.addColorStop(0.28, '#4cc0e0');
    poolGrad.addColorStop(0.72, '#1a7ca8');
    poolGrad.addColorStop(1, '#0e4c6b');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, wellR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding concentric spring ripples
    for (const rp of ripples) {
      if (Math.hypot(rp.x - aq.x, rp.y - aq.y) > 40) continue;
      const t = rp.life / rp.maxLife;
      ctx.strokeStyle = `rgba(225, 248, 255, ${(1 - t) * 0.85})`;
      ctx.lineWidth = 2.2 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(aq.x, aq.y, Math.min(rp.r, wellR + 36), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mossy limestone stone coping ring
    for (const st of copingStones) {
      const sx = aq.x + Math.cos(st.a) * (wellR + 4);
      const sy = aq.y + Math.sin(st.a) * (wellR + 4);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(st.a + Math.PI * 0.5);
      ctx.fillStyle = 'rgba(26, 36, 22, 0.34)';
      ctx.beginPath();
      ctx.ellipse(2, 4, st.rx * ease, st.ry * ease, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.shade;
      ctx.beginPath();
      ctx.ellipse(0, 0, st.rx * ease, st.ry * ease, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 240, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-2, -2, st.rx * 0.55 * ease, st.ry * 0.45 * ease, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bubbling white spring crest eruption center
    const boil = reducedMotion ? 0 : Math.sin(state.time * 12) * 3.5;
    ctx.fillStyle = 'rgba(242, 252, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(aq.x, aq.y, (13 + boil) * ease, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sparkling parabolic water fountain droplets
  for (const d of droplets) {
    const t = d.life / d.maxLife;
    ctx.fillStyle = `rgba(218, 246, 255, ${(1 - t) * 0.92})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (1 - t * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBrassDowsingRods() {
  const gripSpread = 62;
  const rodLen = 198;
  const baseX = state.rodX;
  const baseY = state.rodY;

  const grips = [
    { side: -1, x: baseX - 96, y: baseY - gripSpread, angle: state.crossAngle }, // upper rod swings down-right
    { side: 1, x: baseX - 96, y: baseY + gripSpread, angle: -state.crossAngle }, // lower rod swings up-right
  ];

  // Subtle brass protractor angle arc showing honest crossing degrees
  if (Math.abs(state.crossAngle) > 0.08) {
    const deg = Math.abs((state.crossAngle * 2 * 180) / Math.PI);
    ctx.save();
    ctx.strokeStyle = 'rgba(163, 116, 34, 0.56)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(baseX + 8, baseY, 44, -state.crossAngle, state.crossAngle);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7c5312';
    ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${deg.toFixed(0)}°`, baseX + 58, baseY + 4);
    ctx.restore();
  }

  for (const g of grips) {
    const tipX = g.x + Math.cos(g.angle) * rodLen;
    const tipY = g.y + Math.sin(g.angle) * rodLen;

    // Grounded soft shadow on sunlit meadow grass
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 38, 22, 0.24)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.x + 12, g.y + 18);
    ctx.lineTo(tipX + 14, tipY + 20);
    ctx.stroke();
    ctx.restore();

    // Gleaming polished brass shaft
    ctx.save();
    const bg = ctx.createLinearGradient(g.x, g.y - 5, g.x, g.y + 5);
    bg.addColorStop(0, '#fae29a');
    bg.addColorStop(0.45, '#c99335');
    bg.addColorStop(1, '#6f4b10');
    ctx.strokeStyle = '#6f4b10';
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#d49d3b';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Crisp specular noon glint along upper edge of brass rod
    ctx.strokeStyle = '#fff0bc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x + 6, g.y - 2);
    ctx.lineTo(tipX - 4, tipY - 2);
    ctx.stroke();

    // Tapered brass pointer tip ferrule
    ctx.fillStyle = '#fae5a6';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Turned walnut & copper-capped diviner handle sleeve
    ctx.fillStyle = '#4e3322';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d49d3b';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.fillStyle = '#fae29a';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function draw() {
  ctx.save();
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.clearRect(0, 0, state.vw, state.vh);

  ctx.translate(state.ox, state.oy);
  ctx.scale(state.scale, state.scale);

  drawMeadowPlan();
  drawAquiferVeins();
  drawDryPegs();
  drawFlowingWells();
  drawBrassDowsingRods();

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
