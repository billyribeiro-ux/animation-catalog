const MAX_HEEL_DEG = 28;
const GUST_THRESHOLD_PX = 420;
const BOAT_CHASE = 2.6;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const canvas = document.getElementById('bay');
const ctx = canvas.getContext('2d', { alpha: false });
const hudWind = document.getElementById('hud-wind');
const hudHeel = document.getElementById('hud-heel');
const hudState = document.getElementById('hud-state');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;
let horizonY = 300;
let waterlineY = 468;

// Pre-baked sun halo sprite
const sunSprite = document.createElement('canvas');
sunSprite.width = 256;
sunSprite.height = 256;
{
  const sctx = sunSprite.getContext('2d');
  const g = sctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 250, 232, 0.96)');
  g.addColorStop(0.24, 'rgba(255, 240, 200, 0.45)');
  g.addColorStop(0.65, 'rgba(255, 232, 186, 0.12)');
  g.addColorStop(1, 'rgba(255, 232, 186, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 256, 256);
}

// Pooled spray droplets & wind streaks (no frame-loop allocations)
const sprays = Array.from({ length: 84 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 2,
  life: 0,
  maxLife: 0.7,
}));

const windLines = Array.from({ length: 16 }, (_, i) => ({
  x: (i / 16) * 1.2,
  y: 0.14 + ((i * 37) % 58) / 100,
  len: 68 + ((i * 29) % 110),
  spd: 0.65 + ((i * 17) % 45) / 100,
}));

const clouds = [
  { x: 0.28, y: 0.17, s: 1.0, spd: 0.004 },
  { x: 0.56, y: 0.12, s: 1.35, spd: 0.003 },
  { x: 0.84, y: 0.22, s: 0.9, spd: 0.005 },
];

let skyGrad = null;
let waterGrad = null;

const state = {
  time: 0,
  // Boat kinematics
  boatX: 0,
  targetX: 0,
  dir: 1,
  // Pointer velocity & gust reservoir
  hasPointer: false,
  lastPX: null,
  lastPY: null,
  strokeEnergy: 0,
  strokeWindow: 0,
  gustPulse: 0, // 0..1 active gust envelope
  wind: 0.28, // start in serene drift (0 = becalmed mirror, 1 = strong gust)
  targetWind: 0.28,
  heel: 0.24, // normalized 0..1
  sailBelly: 0.34,
  sprayTimer: 0,
  lastHudLabel: '',
};

function resize() {
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  horizonY = Math.round(height * 0.42);
  waterlineY = Math.round(height * 0.62);

  skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#5a8eb3');
  skyGrad.addColorStop(0.55, '#97bfd8');
  skyGrad.addColorStop(1, '#f4ede0');

  waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  waterGrad.addColorStop(0, '#80aec5');
  waterGrad.addColorStop(0.22, '#3a7a96');
  waterGrad.addColorStop(0.68, '#1f556e');
  waterGrad.addColorStop(1, '#12384b');

  if (state.boatX === 0) {
    state.boatX = width * 0.44;
    state.targetX = width * 0.48;
  } else {
    state.boatX = Math.max(width * 0.18, Math.min(width * 0.82, state.boatX));
    state.targetX = Math.max(width * 0.18, Math.min(width * 0.82, state.targetX));
  }
}

function spawnSpray(x, y, windAmt, dir) {
  for (let i = 0; i < sprays.length; i++) {
    const s = sprays[i];
    if (!s.active) {
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 14;
      s.y = y + (Math.random() - 0.5) * 6;
      s.vx = dir * (20 + Math.random() * 65) * windAmt - dir * (40 + Math.random() * 90) * windAmt;
      s.vy = -(135 + Math.random() * 210) * windAmt;
      s.r = 2.4 + Math.random() * 4.8;
      s.life = 0;
      s.maxLife = 0.56 + Math.random() * 0.46;
      return;
    }
  }
}

function handleMove(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const clampedX = Math.max(width * 0.20, Math.min(width * 0.80, x));

  if (!state.hasPointer) {
    state.hasPointer = true;
    state.lastPX = x;
    state.lastPY = y;
    state.targetX = clampedX;
    return;
  }

  const dx = x - state.lastPX;
  const dy = y - state.lastPY;
  const stepDist = Math.hypot(dx, dy);
  state.lastPX = x;
  state.lastPY = y;

  if (Math.abs(dx) > 4) state.dir = dx >= 0 ? 1 : -1;
  state.targetX = clampedX;

  // Accumulate stroke displacement across brief swipe window
  state.strokeEnergy += stepDist;
  state.strokeWindow = 0.22;

  if (state.strokeEnergy >= GUST_THRESHOLD_PX) {
    // Full brisk gust wave swelling and then calming gracefully into glass
    state.gustPulse = 1.0;
    state.targetWind = 0.96;
  } else if (stepDist > 55 && state.gustPulse < 0.25) {
    // Gentle breeze ripple for small pointer adjustments
    state.targetWind = Math.max(state.targetWind, Math.min(0.42, stepDist / 260));
  }
}

stage.addEventListener('pointermove', (e) => {
  handleMove(e.clientX, e.clientY);
});

stage.addEventListener('pointerleave', () => {
  state.gustPulse = 0;
  state.strokeEnergy = 0;
  state.targetWind = 0;
});

function update(dt) {
  state.time += dt;

  // Decay stroke accumulation window
  if (state.strokeWindow > 0) {
    state.strokeWindow -= dt;
    if (state.strokeWindow <= 0) {
      state.strokeEnergy = 0;
    }
  }

  // Once gust wave fires, hold peak briefly (~0.68s) then let the bay fall calm to glass!
  if (state.hasPointer) {
    if (state.gustPulse > 0) {
      state.gustPulse = Math.max(0, state.gustPulse - dt * 0.72);
      // Maintain high wind during peak half of gust, then smoothly fall calm
      if (state.gustPulse > 0.32) {
        state.targetWind = 0.96;
      } else {
        state.targetWind = 0;
      }
    } else {
      // No active sweep -> becalm gently toward glass mirror
      state.targetWind *= Math.pow(0.08, dt);
      if (state.targetWind < 0.02) state.targetWind = 0;
    }
  } else {
    // Opening idle state before user moves: serene gentle drift breeze
    state.targetWind = 0.28 + Math.sin(state.time * 0.8) * 0.03;
  }

  const rate = state.targetWind > state.wind ? 6.2 : 3.4;
  state.wind += (state.targetWind - state.wind) * Math.min(1, dt * rate);

  // Smooth heel and sail fullness follow wind velocity with nautical inertia
  const targetHeel = Math.pow(state.wind, 0.9);
  state.heel += (targetHeel - state.heel) * Math.min(1, dt * 4.8);
  const targetBelly = state.wind < 0.05 ? 0 : 0.14 + state.wind * 0.86;
  state.sailBelly += (targetBelly - state.sailBelly) * Math.min(1, dt * 5.2);

  // Steer boat across sunlit bay toward pointer x
  const dxBoat = state.targetX - state.boatX;
  const speedBoost = 0.4 + state.wind * 1.4;
  state.boatX += dxBoat * Math.min(1, dt * BOAT_CHASE * speedBoost);

  // Drifting coastal clouds (slow nearly to stop when becalmed)
  const cloudDrift = 0.15 + state.wind * 1.8;
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].x += clouds[i].spd * cloudDrift * dt;
    if (clouds[i].x > 1.18) clouds[i].x = -0.18;
  }

  // Wind streak ribbons drift in gusts
  for (let i = 0; i < windLines.length; i++) {
    const wl = windLines[i];
    wl.x += wl.spd * (0.18 + state.wind * 1.35) * dt * state.dir;
    if (wl.x > 1.15) wl.x = -0.2;
    if (wl.x < -0.25) wl.x = 1.1;
  }

  // Kick white spray droplets off the plunging bow when wind is strong
  state.sprayTimer += dt;
  if (state.wind > 0.48 && state.sprayTimer > (0.045 - state.wind * 0.024)) {
    state.sprayTimer = 0;
    const bowX = state.boatX + state.dir * 96;
    const bowY = waterlineY + 8 - state.heel * 4;
    const burst = state.wind > 0.78 ? 4 : 2;
    for (let i = 0; i < burst; i++) {
      spawnSpray(bowX, bowY, state.wind, state.dir);
    }
  }

  for (let i = 0; i < sprays.length; i++) {
    const s = sprays[i];
    if (!s.active) continue;
    s.life += dt;
    if (s.life >= s.maxLife) {
      s.active = false;
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 380 * dt;
  }

  // Crisp nautical HUD update
  const knots = Math.round(state.wind * 24);
  const deg = Math.round(state.heel * MAX_HEEL_DEG);
  const label = state.wind >= 0.56 ? 'GUST' : state.wind >= 0.14 ? 'DRIFT' : 'CALM';
  hudWind.textContent = `${String(knots).padStart(2, '0')} KT`;
  hudHeel.textContent = `${String(deg).padStart(2, '0')}°`;
  if (label !== state.lastHudLabel) {
    state.lastHudLabel = label;
    hudState.textContent = label;
    hudState.classList.toggle('gust', label === 'GUST');
  }
}

function drawSkyAndHeadlands() {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // Warm golden sun upper-right
  const sx = width * 0.78;
  const sy = horizonY * 0.42;
  ctx.drawImage(sunSprite, sx - 165, sy - 165, 330, 330);

  // Soft sunlit coastal clouds
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    drawCloud(c.x * width, c.y * height, c.s, 0.58 + state.wind * 0.12);
  }

  // Distant hazy headland silhouette for coastal scale
  ctx.fillStyle = 'rgba(102, 134, 156, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(width * 0.18, horizonY - 38, width * 0.36, horizonY - 10);
  ctx.quadraticCurveTo(width * 0.58, horizonY - 46, width * 0.80, horizonY - 14);
  ctx.quadraticCurveTo(width * 0.92, horizonY - 32, width, horizonY - 8);
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  // Closer muted sage-blue headland
  ctx.fillStyle = 'rgba(64, 102, 122, 0.46)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(width * 0.14, horizonY - 18, width * 0.28, horizonY);
  ctx.moveTo(width * 0.66, horizonY);
  ctx.quadraticCurveTo(width * 0.84, horizonY - 26, width, horizonY - 4);
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  // Angled wind streak lines slicing across the sky during gusts
  if (state.wind > 0.34) {
    const alpha = Math.min(0.45, (state.wind - 0.34) * 0.72);
    ctx.strokeStyle = `rgba(255, 252, 244, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < windLines.length; i++) {
      const wl = windLines[i];
      const wx = wl.x * width;
      const wy = wl.y * height;
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + wl.len * state.dir * (0.6 + state.wind * 0.6), wy + (wy < horizonY ? 3 : 0));
    }
    ctx.stroke();
  }
}

function drawCloud(x, y, s, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = `rgba(250, 246, 238, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 16, 0, 0, Math.PI * 2);
  ctx.ellipse(-28, -4, 34, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(24, -7, 40, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBayWater(phase) {
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle mirror tint glow when wind drops calm so the bay reads as bright glass
  const calm = Math.max(0, 1 - state.wind * 2.2);
  if (calm > 0.02) {
    const mirrorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    mirrorGrad.addColorStop(0, `rgba(244, 237, 224, ${(calm * 0.34).toFixed(3)})`);
    mirrorGrad.addColorStop(0.45, `rgba(151, 191, 216, ${(calm * 0.24).toFixed(3)})`);
    mirrorGrad.addColorStop(1, `rgba(74, 128, 152, ${(calm * 0.14).toFixed(3)})`);
    ctx.fillStyle = mirrorGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);
  }

  // Sun reflection ribbon down the bay (soft tapered rounded glints)
  const sx = width * 0.78;
  for (let i = 0; i < 20; i++) {
    const u = i / 19;
    const y = horizonY + 10 + Math.pow(u, 1.38) * (height - horizonY - 26);
    const waveW = (14 + u * 48 + state.wind * (10 + u * 36)) * (0.7 + 0.45 * Math.abs(Math.sin(phase * 1.1 + i * 0.85)));
    const wobble = Math.sin(phase * (1.2 + state.wind * 3.8) + i * 1.3) * (state.wind * 24 + 3);
    const a = (0.16 - u * 0.085) * (1 - state.wind * 0.25);
    ctx.fillStyle = `rgba(255, 248, 228, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sx + wobble, y, waveW, 1.2 + state.wind * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dynamic wave crests (flat whisper lines when becalmed -> steep whitecaps in gust!)
  if (state.wind > 0.04) {
    const rows = 14;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const yBase = horizonY + 18 + Math.pow(t, 1.24) * (height - horizonY - 30);
      const amp = (0.4 + state.wind * 8.2) * (0.35 + t * 0.85);
      const freq = 0.011 - t * 0.004;
      const spd = phase * (1.0 + state.wind * 3.6) * state.dir;

      ctx.beginPath();
      for (let x = 0; x <= width; x += 24) {
        const y = yBase + Math.sin(x * freq - spd + r * 2.1) * amp + Math.cos(x * freq * 1.8 + spd * 0.7) * (amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lineAlpha = (0.06 + state.wind * 0.24) * (0.4 + t * 0.6);
      ctx.strokeStyle = `rgba(244, 248, 250, ${lineAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + state.wind * 1.9 * (0.4 + t * 0.6);
      ctx.stroke();

      // Tapered crescent wave foam crests in strong gusts (no flat ovals)
      if (state.wind > 0.56 && r % 2 === 1) {
        const crestAlpha = Math.min(0.75, (state.wind - 0.5) * 1.3);
        ctx.strokeStyle = `rgba(255, 253, 248, ${crestAlpha.toFixed(3)})`;
        ctx.lineWidth = 2.0 + t * 2.0;
        ctx.lineCap = 'round';
        for (let k = 0; k < 5; k++) {
          const cx = ((k * 0.23 + r * 0.07 + state.time * 0.09 * state.dir) % 1.08) * width;
          const span = 24 + t * 26;
          ctx.beginPath();
          for (let dx = -span * 0.5; dx <= span * 0.5; dx += 6) {
            const px = cx + dx;
            const py = yBase + Math.sin(px * freq - spd + r * 2.1) * amp + Math.cos(px * freq * 1.8 + spd * 0.7) * (amp * 0.35) - 1;
            if (dx === -span * 0.5) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }
    }
  } else {
    // Whisper-flat mirror hairline ripples when becalmed
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.14)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) {
      const y = horizonY + 34 + i * 52;
      ctx.beginPath();
      ctx.moveTo(width * (0.12 + i * 0.04), y);
      ctx.lineTo(width * (0.34 + i * 0.06), y);
      ctx.stroke();
    }
  }
}

function drawSloop(isReflection) {
  const heelRad = state.heel * (MAX_HEEL_DEG * Math.PI / 180);
  const bob = Math.sin(state.time * (1.8 + state.wind * 3.4)) * (0.5 + state.wind * 5.2);
  const belly = state.sailBelly;
  const calm = Math.max(0, 1 - state.wind * 2.4);

  ctx.save();
  ctx.translate(state.boatX, waterlineY + (isReflection ? 14 : bob));
  ctx.scale(state.dir, isReflection ? -0.92 : 1);

  if (isReflection) {
    // Reflection is crisp & bold when becalmed mirror, faint & smeared in gusty chop!
    ctx.globalAlpha = 0.14 + calm * 0.56;
  }

  // Slight dramatic heel tilt leaning away with the wind
  ctx.rotate(isReflection ? heelRad * 0.96 : -heelRad * 0.42);
  // Extra 3D sail projection pitch when heeling hard
  const mastLean = state.heel * 0.28;

  // --- Wake / bow wave (only above water) ---
  if (!isReflection && state.wind > 0.06) {
    ctx.save();
    const wakeLen = 80 + state.wind * 290;
    const wakeAlpha = 0.2 + state.wind * 0.68;
    // Tapered foaming wake wedge trailing astern
    const wakeGrad = ctx.createLinearGradient(-76, 8, -76 - wakeLen, 6);
    wakeGrad.addColorStop(0, `rgba(255, 253, 248, ${wakeAlpha.toFixed(3)})`);
    wakeGrad.addColorStop(0.55, `rgba(244, 248, 250, ${(wakeAlpha * 0.45).toFixed(3)})`);
    wakeGrad.addColorStop(1, 'rgba(244, 248, 250, 0)');
    ctx.fillStyle = wakeGrad;
    ctx.beginPath();
    ctx.moveTo(-78, 5);
    ctx.quadraticCurveTo(-78 - wakeLen * 0.45, 9 + state.wind * 4, -78 - wakeLen, 8);
    ctx.quadraticCurveTo(-78 - wakeLen * 0.45, 19 + state.wind * 14, -78, 12);
    ctx.closePath();
    ctx.fill();

    // Foamy churning bow wave curling up the prow in gust
    if (state.wind > 0.35) {
      ctx.fillStyle = `rgba(255, 253, 248, ${Math.min(0.92, state.wind).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(86, 6);
      ctx.quadraticCurveTo(122, -4 - state.wind * 20, 102, 16);
      ctx.quadraticCurveTo(60, 20, 12, 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // --- Mast & Rigging ---
  ctx.save();
  ctx.rotate(mastLean);

  // Tapered aluminum mast
  ctx.strokeStyle = isReflection ? '#d5e2ea' : '#263440';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(0, -214);
  ctx.stroke();

  // Forestay & backstay
  ctx.strokeStyle = isReflection ? 'rgba(220,234,242,0.45)' : 'rgba(20, 38, 54, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -206);
  ctx.lineTo(108, -6);
  ctx.moveTo(0, -210);
  ctx.lineTo(-88, -10);
  ctx.stroke();

  // Mainsail (slack & gently drooping when becalmed -> dramatically bellied wing in gust!)
  const mainCurve = belly * 68;
  const mainFootDroop = calm * 14;
  ctx.beginPath();
  ctx.moveTo(1, -206);
  ctx.bezierCurveTo(
    -12 - mainCurve * 0.55,
    -148,
    -24 - mainCurve * 1.15,
    -82,
    -96 + calm * 24,
    -24 + mainFootDroop
  );
  ctx.quadraticCurveTo(-42, -16 + mainFootDroop, 2, -26);
  ctx.closePath();

  const mainGrad = ctx.createLinearGradient(-90, -140, 6, -120);
  if (isReflection) {
    mainGrad.addColorStop(0, '#dde5e8');
    mainGrad.addColorStop(1, '#f7f3e9');
  } else {
    mainGrad.addColorStop(0, '#dfd6c4');
    mainGrad.addColorStop(0.55, '#f6f1e4');
    mainGrad.addColorStop(1, '#fffdf7');
  }
  ctx.fillStyle = mainGrad;
  ctx.fill();
  ctx.strokeStyle = isReflection ? 'rgba(20,38,54,0.18)' : 'rgba(20, 38, 54, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle horizontal canvas batten seams on mainsail
  ctx.strokeStyle = 'rgba(20, 38, 54, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(1, -150);
  ctx.quadraticCurveTo(-18 - mainCurve * 0.32, -145, -36 - mainCurve * 0.36, -142);
  ctx.moveTo(2, -98);
  ctx.quadraticCurveTo(-24 - mainCurve * 0.44, -92, -62 - mainCurve * 0.48, -90);
  ctx.stroke();

  // Boom spar
  ctx.strokeStyle = isReflection ? '#8fa7b8' : '#263440';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(3, -26);
  ctx.lineTo(-98 + calm * 20, -24 + mainFootDroop * 0.5);
  ctx.stroke();

  // Headsail / Jib
  const jibCurve = belly * 48;
  ctx.beginPath();
  ctx.moveTo(2, -198);
  ctx.quadraticCurveTo(56 + jibCurve * 0.45, -108, 108, -8);
  ctx.quadraticCurveTo(52 + jibCurve * 0.55, -24 + calm * 12, 10, -28 + calm * 10);
  ctx.quadraticCurveTo(18 + jibCurve * 0.35, -110, 2, -198);
  ctx.closePath();

  const jibGrad = ctx.createLinearGradient(0, -140, 108, -60);
  jibGrad.addColorStop(0, '#fffdf7');
  jibGrad.addColorStop(1, isReflection ? '#d6e2e8' : '#e6dfd0');
  ctx.fillStyle = jibGrad;
  ctx.fill();
  ctx.strokeStyle = isReflection ? 'rgba(20,38,54,0.16)' : 'rgba(20, 38, 54, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Red masthead burgee / telltale (droops vertically in calm, snaps flat in gust!)
  ctx.save();
  ctx.translate(0, -214);
  ctx.fillStyle = '#c84630';
  ctx.beginPath();
  if (state.wind < 0.08) {
    // Slack limp pennant hanging straight down
    ctx.moveTo(0, 0);
    ctx.lineTo(7, 22);
    ctx.lineTo(0, 18);
  } else {
    const snap = Math.sin(state.time * (14 + state.wind * 26)) * (2 + state.wind * 3);
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18, -3 + snap, -34 - state.wind * 12, 2 + snap);
    ctx.lineTo(-10, 9);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore(); // end mast group

  // --- Hull ---
  ctx.beginPath();
  ctx.moveTo(112, -14); // sharp raked bow
  ctx.quadraticCurveTo(64, 16, -24, 16);
  ctx.lineTo(-92, 11); // transom bottom
  ctx.lineTo(-98, -12); // stern rake
  ctx.quadraticCurveTo(-24, -4, 48, -10);
  ctx.closePath();
  ctx.fillStyle = isReflection ? '#e3e8e6' : '#f7f3e9';
  ctx.fill();
  ctx.strokeStyle = isReflection ? 'rgba(20,38,54,0.22)' : '#1a2f3e';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Terracotta-red boot stripe along the waterline
  ctx.fillStyle = '#c84630';
  ctx.beginPath();
  ctx.moveTo(99, 2);
  ctx.quadraticCurveTo(46, 11, -92, 10);
  ctx.lineTo(-94, 4);
  ctx.quadraticCurveTo(42, 4, 105, -5);
  ctx.closePath();
  ctx.fill();

  // Warm teak sheer rail accent
  ctx.strokeStyle = '#9e6b3f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-98, -12);
  ctx.quadraticCurveTo(-24, -4, 48, -10);
  ctx.lineTo(112, -14);
  ctx.stroke();

  // Tiny sailor silhouette seated on high gunwale when heeling
  if (!isReflection) {
    ctx.fillStyle = '#182b3a';
    ctx.beginPath();
    ctx.arc(-44, -22, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-51, -8);
    ctx.quadraticCurveTo(-45, -18, -36, -12);
    ctx.lineTo(-34, -6);
    ctx.lineTo(-52, -6);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSpray() {
  for (let i = 0; i < sprays.length; i++) {
    const s = sprays[i];
    if (!s.active) continue;
    const a = 1 - s.life / s.maxLife;
    ctx.globalAlpha = a * 0.92;
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * (0.4 + a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMirrorRipples() {
  // Subtle horizontal glass ripple slices over the inverted reflection when wind is calm or low
  const calm = Math.max(0, 1 - state.wind * 1.4);
  if (calm <= 0.05) return;
  ctx.strokeStyle = `rgba(255, 252, 244, ${(calm * 0.16).toFixed(3)})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = waterlineY + 34 + i * 28;
    const sway = Math.sin(state.time * 1.4 + i) * (2 + state.wind * 10);
    ctx.beginPath();
    ctx.moveTo(state.boatX - 96 + i * 8 + sway, y);
    ctx.lineTo(state.boatX + 96 - i * 8 + sway, y);
    ctx.stroke();
  }
}

function render() {
  drawSkyAndHeadlands();
  drawBayWater(state.time);
  drawSloop(true); // vertically inverted bay reflection
  drawMirrorRipples();
  drawSloop(false);
  drawSpray();
}

function seedReducedMotion() {
  state.wind = 0.68;
  state.heel = 0.62;
  state.sailBelly = 0.72;
  state.boatX = width * 0.50;
  hudWind.textContent = '16 KT';
  hudHeel.textContent = '17°';
  hudState.textContent = 'GUST';
  hudState.classList.add('gust');
  for (let i = 0; i < 16; i++) {
    spawnSpray(state.boatX + 96, waterlineY + 4, 0.72, 1);
    sprays[i].x += Math.random() * -42;
    sprays[i].y -= Math.random() * 44;
    sprays[i].life = 0.12;
  }
  render();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) render();
});

if (reducedMotion) {
  seedReducedMotion();
} else {
  render();
  requestAnimationFrame(loop);
}
