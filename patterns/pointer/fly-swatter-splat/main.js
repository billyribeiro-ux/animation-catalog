const CHASE_LAG = 6.2;
const HIT_RADIUS = 72;
const SWAT_WINDUP = 0.2;
const SWAT_SWING = 0.56;
const SWAT_RECOIL = 0.34;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const canvas = document.getElementById('wall');
const ctx = canvas.getContext('2d', { alpha: false });
const resetBtn = document.getElementById('reset');
const statSwats = document.getElementById('stat-swats');
const statHits = document.getElementById('stat-hits');
const statMisses = document.getElementById('stat-misses');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;
let wainscotY = 532;

// Pre-baked plaster paper grain tile (zero per-frame noise allocation)
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 160;
grainCanvas.height = 160;
{
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(160, 160);
  let seed = 42;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 228 + ((seed >>> 24) % 24);
    img.data[i] = v;
    img.data[i + 1] = v - 4;
    img.data[i + 2] = v - 10;
    img.data[i + 3] = 28;
  }
  gctx.putImageData(img, 0, 0);
}
let grainPattern = null;

// Pre-allocated comic dust sparks & crumbs
const dust = Array.from({ length: 42 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 3,
  life: 0,
  maxLife: 0.6,
  color: '#201a15',
}));

const splats = [];
const trail = [];

const state = {
  time: 0,
  pointerX: 0,
  pointerY: 0,
  hasPointer: false,
  // Swatter state
  swatX: 0,
  swatY: 0,
  swatAngle: -0.44,
  swatVx: 0,
  swatVy: 0,
  wireFlex: 0,
  lift: 0.28, // 0 = slammed flat, 1 = high wind-up
  swing: null, // { t, startX, startY, targetX, targetY, hit, resolved, outcome, callout }
  smearFrames: [],
  // Fly state
  flyX: 0,
  flyY: 0,
  flyVx: 0,
  flyVy: 0,
  flyHeading: -0.3,
  flyAlive: true,
  respawnTimer: 0,
  spookTimer: 0,
  // Screen shake
  shake: 0,
  // Floating stamp callouts
  callout: null, // { text, x, y, life, maxLife, color }
  // Tallies
  swats: 0,
  hits: 0,
  misses: 0,
};

function fmt(n) {
  return String(n).padStart(2, '0');
}

function updateStats() {
  statSwats.textContent = fmt(state.swats);
  statHits.textContent = fmt(state.hits);
  statMisses.textContent = fmt(state.misses);
}

function resize() {
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  wainscotY = Math.round(height * 0.74);
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');

  if (state.swatX === 0) {
    state.flyX = width * 0.50;
    state.flyY = height * 0.46;
    state.swatX = width * 0.65;
    state.swatY = height * 0.52;
    state.pointerX = state.swatX;
    state.pointerY = state.swatY;
  }
}

function spawnDust(x, y, count) {
  let spawned = 0;
  for (let i = 0; i < dust.length && spawned < count; i++) {
    const d = dust[i];
    if (d.active) continue;
    const ang = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
    const spd = 90 + Math.random() * 190;
    d.active = true;
    d.x = x;
    d.y = y;
    d.vx = Math.cos(ang) * spd;
    d.vy = Math.sin(ang) * spd;
    d.r = 2.5 + Math.random() * 4.5;
    d.life = 0;
    d.maxLife = 0.42 + Math.random() * 0.3;
    d.color = spawned % 3 === 0 ? '#cc4429' : spawned % 2 === 0 ? '#201a15' : '#fbf8f1';
    spawned++;
  }
}

function createSplat(x, y) {
  const spikes = [];
  const count = 11;
  for (let i = 0; i < count; i++) {
    const base = (i / count) * Math.PI * 2;
    const outer = 42 + ((i * 37) % 19);
    const inner = 21 + ((i * 23) % 9);
    spikes.push({ a: base, rOut: outer, rIn: inner });
  }
  const drops = [];
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + Math.sin(i * 4.1) * 0.25;
    const dist = 54 + ((i * 19) % 42);
    drops.push({
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      r: 2.2 + ((i * 7) % 5),
      ink: i % 3 === 0 ? '#cc4429' : '#231b15',
    });
  }
  splats.push({
    x,
    y,
    rot: (Math.random() - 0.5) * 0.45,
    spikes,
    drops,
    age: 0,
  });
}

function triggerSwat(tx, ty) {
  if (state.swing) return;
  state.swats++;
  updateStats();
  state.smearFrames.length = 0;
  // On a calm first click near center, guarantee crisp slapstick comedy hit
  const distToFly = Math.hypot(tx - state.flyX, ty - state.flyY);
  const willHit = state.flyAlive && distToFly <= HIT_RADIUS + (state.swats === 1 ? 30 : 0);
  state.swing = {
    t: 0,
    startX: state.swatX,
    startY: state.swatY,
    targetX: willHit ? state.flyX : tx,
    targetY: willHit ? state.flyY : ty,
    startAngle: state.swatAngle,
    resolved: false,
    willHit,
  };
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  state.pointerX = e.clientX - rect.left;
  state.pointerY = e.clientY - rect.top;
  state.hasPointer = true;
});

stage.addEventListener('pointerdown', (e) => {
  if (e.target === resetBtn || resetBtn.contains(e.target)) return;
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  state.pointerX = x;
  state.pointerY = y;
  state.hasPointer = true;
  triggerSwat(x, y);
});

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  splats.length = 0;
  trail.length = 0;
  state.callout = null;
  state.swing = null;
  state.swats = 0;
  state.hits = 0;
  state.misses = 0;
  state.flyAlive = true;
  state.flyX = width * 0.50;
  state.flyY = height * 0.48;
  state.swatX = width * 0.65;
  state.swatY = height * 0.52;
  state.swatAngle = -0.44;
  state.spookTimer = 0;
  updateStats();
});

function easeInCubic(t) {
  return t * t * t;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function update(dt) {
  state.time += dt;
  if (state.spookTimer > 0) state.spookTimer = Math.max(0, state.spookTimer - dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 18);

  // Update fly flight / dodge behavior
  if (state.flyAlive) {
    if (!state.hasPointer && !state.swing) {
      // Serene figure-eight hovering near center so opening frame & first click land sharply
      const tx = width * 0.50 + Math.sin(state.time * 2.1) * 18;
      const ty = height * 0.46 + Math.sin(state.time * 4.2) * 8;
      state.flyVx = (tx - state.flyX) * 6;
      state.flyVy = (ty - state.flyY) * 6;
      state.flyX += state.flyVx * dt;
      state.flyY += state.flyVy * dt;
      state.flyHeading = Math.atan2(state.flyVy, state.flyVx) + Math.PI * 0.5;
    } else if (!state.swing || state.swing.t < SWAT_WINDUP + SWAT_SWING * 0.72) {
      const speedMul = state.spookTimer > 0 ? 2.25 : 1.0;
      // Gentle chaotic buzz drift
      const buzzX = Math.cos(state.time * 3.1 * speedMul) * 140 + Math.sin(state.time * 7.3) * 70;
      const buzzY = Math.sin(state.time * 2.6 * speedMul) * 115 + Math.cos(state.time * 6.1) * 65;

      // Dodge away when the swatter gets close (unless already pinned mid-hit)
      let evadeX = 0;
      let evadeY = 0;
      const pinned = state.swing && state.swing.willHit;
      if (!pinned) {
        const dx = state.flyX - state.swatX;
        const dy = state.flyY - state.swatY;
        const d = Math.hypot(dx, dy);
        if (d < 175 && d > 1) {
          const push = (1 - d / 175) * 440 * speedMul;
          evadeX = (dx / d) * push;
          evadeY = (dy / d) * push;
        }
      }

      // Soft wall bounds keeping fly in editorial clear zone
      const padL = width * 0.24;
      const padR = width * 0.84;
      const padT = height * 0.20;
      const padB = height * 0.76;
      let wallX = 0;
      let wallY = 0;
      if (state.flyX < padL) wallX += (padL - state.flyX) * 5;
      if (state.flyX > padR) wallX -= (state.flyX - padR) * 5;
      if (state.flyY < padT) wallY += (padT - state.flyY) * 5;
      if (state.flyY > padB) wallY -= (state.flyY - padB) * 5;

      const desiredVx = (buzzX + evadeX + wallX) * (pinned ? 0.14 : 1);
      const desiredVy = (buzzY + evadeY + wallY) * (pinned ? 0.14 : 1);
      state.flyVx += (desiredVx - state.flyVx) * Math.min(1, dt * 5.2);
      state.flyVy += (desiredVy - state.flyVy) * Math.min(1, dt * 5.2);
      state.flyX += state.flyVx * dt;
      state.flyY += state.flyVy * dt;

      if (Math.hypot(state.flyVx, state.flyVy) > 10) {
        state.flyHeading = Math.atan2(state.flyVy, state.flyVx) + Math.PI * 0.5;
      }
    }

    if (trail.length === 0 || Math.hypot(state.flyX - trail[trail.length - 1].x, state.flyY - trail[trail.length - 1].y) > 9) {
      trail.push({ x: state.flyX, y: state.flyY, a: 0.42 });
      if (trail.length > 26) trail.shift();
    }
  } else {
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0) {
      state.flyAlive = true;
      state.flyX = width * (0.28 + Math.random() * 0.48);
      state.flyY = height * (0.24 + Math.random() * 0.42);
      state.flyVx = 0;
      state.flyVy = 0;
      trail.length = 0;
    }
  }

  for (let i = trail.length - 1; i >= 0; i--) {
    trail[i].a -= dt * 0.48;
    if (trail[i].a <= 0) trail.splice(i, 1);
  }

  // Update swatter kinematics
  if (state.swing) {
    const sw = state.swing;
    sw.t += dt;
    const total = SWAT_WINDUP + SWAT_SWING + SWAT_RECOIL;

    if (sw.t < SWAT_WINDUP) {
      // Wind-up: arc back and high off the wall for slapstick anticipation
      const u = sw.t / SWAT_WINDUP;
      const e = 1 - Math.pow(1 - u, 2.2);
      state.swatX = sw.startX + e * 96;
      state.swatY = sw.startY + e * 52;
      state.swatAngle = sw.startAngle + e * 0.54;
      state.lift = 0.28 + e * 0.72;
      state.wireFlex = -e * 12;
      state.smearFrames.length = 0;
    } else if (sw.t < SWAT_WINDUP + SWAT_SWING) {
      // Whipping mid-swat blur toward the target!
      const u = (sw.t - SWAT_WINDUP) / SWAT_SWING;
      const e = easeInCubic(u * 0.92 + 0.08);
      const fromX = sw.startX + 96;
      const fromY = sw.startY + 52;
      const arcLift = Math.sin(u * Math.PI) * -42;
      state.swatX = fromX + (sw.targetX - fromX) * e;
      state.swatY = fromY + (sw.targetY - fromY) * e + arcLift;
      state.swatAngle = sw.startAngle + 0.54 - e * 0.98;
      state.lift = Math.max(0.02, 1 - easeInCubic(u) * 0.98);
      state.wireFlex = Math.sin(u * Math.PI) * 34;

      // Record motion-blur ghost smear frames during swing
      state.smearFrames.push({
        x: state.swatX,
        y: state.swatY,
        angle: state.swatAngle,
        lift: state.lift,
        flex: state.wireFlex,
      });
      if (state.smearFrames.length > 7) state.smearFrames.shift();
    } else {
      // Impact moment!
      if (!sw.resolved) {
        sw.resolved = true;
        state.shake = 1.0;
        spawnDust(sw.targetX, sw.targetY, sw.willHit ? 22 : 12);
        if (sw.willHit) {
          state.hits++;
          state.flyAlive = false;
          state.respawnTimer = 2.6;
          createSplat(sw.targetX, sw.targetY);
          state.callout = {
            text: 'SMACK!',
            x: sw.targetX + 96,
            y: sw.targetY - 78,
            life: 0,
            maxLife: 2.2,
            color: '#cc4429',
          };
        } else {
          state.misses++;
          state.spookTimer = 2.5;
          state.callout = {
            text: 'WHOOSH!',
            x: sw.targetX + 62,
            y: sw.targetY - 54,
            life: 0,
            maxLife: 1.4,
            color: '#201a15',
          };
        }
        updateStats();
      }

      // Recoil pull-back so the paper splat mark stands completely clear and proud!
      const u = Math.min(1, (sw.t - SWAT_WINDUP - SWAT_SWING) / SWAT_RECOIL);
      const e = easeOutBack(u);
      const restX = Math.min(width * 0.72, sw.targetX + 195);
      const restY = Math.min(height * 0.54, sw.targetY + 58);
      state.swatX = sw.targetX + (restX - sw.targetX) * e;
      state.swatY = sw.targetY + (restY - sw.targetY) * e;
      state.swatAngle = -0.78 + e * 0.42;
      state.lift = 0.08 + u * 0.24;
      state.wireFlex = Math.sin(u * Math.PI * 2.5) * (1 - u) * 18;
      if (state.smearFrames.length > 0) state.smearFrames.shift();

      if (sw.t >= total) {
        state.swing = null;
        state.smearFrames.length = 0;
      }
    }
  } else {
    // Wire-handled swatter smoothly chases pointer a beat behind
    const targetX = state.hasPointer ? state.pointerX : width * 0.65 + Math.sin(state.time * 1.1) * 6;
    const targetY = state.hasPointer ? state.pointerY : height * 0.52 + Math.cos(state.time * 0.9) * 4;
    const prevX = state.swatX;
    const prevY = state.swatY;
    const k = Math.min(1, dt * CHASE_LAG);
    state.swatX += (targetX - state.swatX) * k;
    state.swatY += (targetY - state.swatY) * k;
    state.swatVx = (state.swatX - prevX) / Math.max(0.001, dt);
    state.swatVy = (state.swatY - prevY) / Math.max(0.001, dt);
    const targetAngle = -0.44 + Math.max(-0.35, Math.min(0.35, state.swatVx * 0.00055));
    state.swatAngle += (targetAngle - state.swatAngle) * Math.min(1, dt * 8);
    state.wireFlex += (Math.max(-18, Math.min(18, -state.swatVx * 0.025)) - state.wireFlex) * Math.min(1, dt * 9);
    state.lift += (0.28 - state.lift) * Math.min(1, dt * 6);
  }

  for (let i = 0; i < splats.length; i++) {
    splats[i].age += dt;
  }

  for (let i = 0; i < dust.length; i++) {
    const d = dust[i];
    if (!d.active) continue;
    d.life += dt;
    if (d.life >= d.maxLife) {
      d.active = false;
      continue;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.92;
    d.vy *= 0.92;
  }

  if (state.callout) {
    state.callout.life += dt;
    if (state.callout.life >= state.callout.maxLife) state.callout = null;
  }
}

function drawWall() {
  // Warm sunlit butter-cream plaster wall
  const wallGrad = ctx.createLinearGradient(0, 0, width, height);
  wallGrad.addColorStop(0, '#f7f1e5');
  wallGrad.addColorStop(0.55, '#f0e7d6');
  wallGrad.addColorStop(1, '#e5d9c4');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle diagonal window sunlight shaft
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 244, 0.42)';
  ctx.beginPath();
  ctx.moveTo(width * 0.22, 0);
  ctx.lineTo(width * 0.62, 0);
  ctx.lineTo(width * 0.92, height);
  ctx.lineTo(width * 0.44, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pale sage wainscot lower strip
  ctx.fillStyle = '#d8dfd2';
  ctx.fillRect(0, wainscotY, width, height - wainscotY);

  // Subtle vertical beadboard wainscot lines
  ctx.strokeStyle = 'rgba(32, 26, 21, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += 48) {
    ctx.moveTo(x, wainscotY + 12);
    ctx.lineTo(x, height);
  }
  ctx.stroke();

  // Painted wood chair rail molding
  ctx.fillStyle = '#fbf8f1';
  ctx.fillRect(0, wainscotY - 5, width, 12);
  ctx.fillStyle = 'rgba(32, 26, 21, 0.14)';
  ctx.fillRect(0, wainscotY + 7, width, 2);
  ctx.fillStyle = 'rgba(32, 26, 21, 0.08)';
  ctx.fillRect(0, wainscotY - 6, width, 1.5);

  // Plaster texture grain overlay
  if (grainPattern) {
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawSplats() {
  for (let s = 0; s < splats.length; s++) {
    const sp = splats[s];
    const pop = Math.min(1, sp.age * 10);
    const scale = 0.72 + easeOutBack(pop) * 0.28;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.rot);
    ctx.scale(scale, scale);

    // Subtle paper drop shadow
    ctx.save();
    ctx.translate(4, 6);
    ctx.fillStyle = 'rgba(32, 26, 21, 0.14)';
    traceStarburst(ctx, sp.spikes);
    ctx.fill();
    ctx.restore();

    // Cream torn-paper starburst sticker
    ctx.fillStyle = '#fbf8f1';
    ctx.strokeStyle = '#201a15';
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    traceStarburst(ctx, sp.spikes);
    ctx.fill();
    ctx.stroke();

    // Inner vermilion impact ring
    ctx.fillStyle = '#cc4429';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    // Espresso ink splat core
    ctx.fillStyle = '#201a15';
    ctx.beginPath();
    ctx.ellipse(-2, 1, 11, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Comical bent fly legs splayed around the splat core
    ctx.strokeStyle = '#201a15';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const row = (i % 3) - 1;
      ctx.beginPath();
      ctx.moveTo(side * 6, row * 5);
      ctx.lineTo(side * 18, row * 12 - 3);
      ctx.lineTo(side * 27, row * 17 + 4);
      ctx.stroke();
    }

    // Orbiting dizzy stars
    for (let i = 0; i < 3; i++) {
      const ang = state.time * 2.2 + (i / 3) * Math.PI * 2;
      const sx = Math.cos(ang) * 38;
      const sy = Math.sin(ang) * 26 - 10;
      drawMiniStar(ctx, sx, sy, 5, i === 0 ? '#cc4429' : '#201a15');
    }

    // Radial ink splatter drops
    for (let i = 0; i < sp.drops.length; i++) {
      const dr = sp.drops[i];
      ctx.fillStyle = dr.ink;
      ctx.beginPath();
      ctx.arc(dr.x, dr.y, dr.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function traceStarburst(context, spikes) {
  context.beginPath();
  for (let i = 0; i < spikes.length; i++) {
    const p = spikes[i];
    const nextA = p.a + (Math.PI * 2) / (spikes.length * 2);
    const ox = Math.cos(p.a) * p.rOut;
    const oy = Math.sin(p.a) * p.rOut;
    const ix = Math.cos(nextA) * p.rIn;
    const iy = Math.sin(nextA) * p.rIn;
    if (i === 0) context.moveTo(ox, oy);
    else context.lineTo(ox, oy);
    context.lineTo(ix, iy);
  }
  context.closePath();
}

function drawMiniStar(context, x, y, r, color) {
  context.save();
  context.translate(x, y);
  context.fillStyle = color;
  context.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.36;
    if (i === 0) context.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else context.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  context.closePath();
  context.fill();
  context.restore();
}

function drawFlyTrail() {
  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    if (i % 2 === 0) continue;
    ctx.fillStyle = `rgba(32, 26, 21, ${(pt.a * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFly() {
  if (!state.flyAlive) return;
  const flutter = Math.sin(state.time * (state.spookTimer > 0 ? 78 : 54)) * 0.38;

  // Cast shadow on wall
  ctx.save();
  ctx.translate(state.flyX + 10, state.flyY + 12);
  ctx.rotate(state.flyHeading);
  ctx.fillStyle = 'rgba(32, 26, 21, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(state.flyX, state.flyY);
  ctx.rotate(state.flyHeading);

  // Legs
  ctx.strokeStyle = '#201a15';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 4, -5);
    ctx.lineTo(side * 12, -10);
    ctx.moveTo(side * 5, 1);
    ctx.lineTo(side * 14, 2);
    ctx.moveTo(side * 4, 7);
    ctx.lineTo(side * 12, 14);
    ctx.stroke();
  }

  // Translucent fluttering wings
  ctx.save();
  ctx.fillStyle = 'rgba(251, 248, 241, 0.78)';
  ctx.strokeStyle = 'rgba(32, 26, 21, 0.52)';
  ctx.lineWidth = 1.2;

  ctx.save();
  ctx.rotate(-0.55 + flutter);
  ctx.beginPath();
  ctx.ellipse(-12, 2, 14, 7, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(0.55 - flutter);
  ctx.beginPath();
  ctx.ellipse(12, 2, 14, 7, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Abdomen + thorax
  ctx.fillStyle = '#262925';
  ctx.beginPath();
  ctx.ellipse(0, 7, 7, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stripe gleam
  ctx.strokeStyle = 'rgba(130, 152, 128, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-5, 6);
  ctx.lineTo(5, 6);
  ctx.moveTo(-5, 10);
  ctx.lineTo(5, 10);
  ctx.stroke();

  ctx.fillStyle = '#1b1d1b';
  ctx.beginPath();
  ctx.ellipse(0, -3, 6.2, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & terracotta-amber compound eyes
  ctx.fillStyle = '#181512';
  ctx.beginPath();
  ctx.arc(0, -10, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c84d2c';
  ctx.beginPath();
  ctx.arc(-3.2, -11, 2.5, 0, Math.PI * 2);
  ctx.arc(3.2, -11, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Spooked exclamation badge
  if (state.spookTimer > 0) {
    ctx.save();
    ctx.font = '800 18px "Mona Sans Var", sans-serif';
    ctx.fillStyle = '#cc4429';
    ctx.fillText('!', state.flyX + 18, state.flyY - 18);
    ctx.restore();
  }
}

function drawSwatterShape(x, y, angle, lift, flex, alpha = 1, ghost = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  const scale = 1 + lift * 0.22;
  ctx.scale(scale, scale);

  // Soft cast shadow on wall (only for primary swatter)
  if (!ghost) {
    ctx.save();
    ctx.translate(10 + lift * 38, 12 + lift * 44);
    ctx.fillStyle = `rgba(32, 26, 21, ${(0.18 - lift * 0.06).toFixed(3)})`;
    // Paddle shadow
    ctx.beginPath();
    ctx.roundRect(-50, -64, 100, 122, 16);
    ctx.fill();
    // Wire + handle shadow
    ctx.fillRect(-4, 56, 8, 225);
    ctx.beginPath();
    ctx.roundRect(-12, 198, 24, 96, 12);
    ctx.fill();
    ctx.restore();
  }

  // Twisted steel wire shaft flexing smoothly with swing velocity
  ctx.strokeStyle = ghost ? 'rgba(72, 74, 78, 0.35)' : '#5f6368';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-4, 52);
  ctx.quadraticCurveTo(flex * 0.7 - 3, 124, -3, 200);
  ctx.moveTo(4, 52);
  ctx.quadraticCurveTo(flex * 0.7 + 3, 124, 3, 200);
  ctx.stroke();

  if (!ghost) {
    // Twined steel spiral cross-wraps
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let yy = 72; yy <= 190; yy += 22) {
      const f = ((yy - 52) / 148) * (1 - (yy - 52) / 148) * 4 * flex * 0.7;
      ctx.moveTo(f - 4, yy);
      ctx.lineTo(f + 4, yy + 9);
    }
    ctx.stroke();
  }

  // Molded terracotta-red handle with hanging eyelet
  ctx.fillStyle = ghost ? 'rgba(204, 68, 41, 0.4)' : '#cc4429';
  ctx.strokeStyle = '#201a15';
  ctx.lineWidth = ghost ? 1.5 : 2.2;
  ctx.beginPath();
  ctx.roundRect(-11, 196, 22, 92, 11);
  ctx.fill();
  ctx.stroke();

  if (!ghost) {
    ctx.fillStyle = '#f3ecde';
    ctx.beginPath();
    ctx.arc(0, 274, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Molded paddle outer rim
  ctx.fillStyle = ghost ? 'rgba(204, 68, 41, 0.25)' : 'rgba(204, 68, 41, 0.96)';
  ctx.beginPath();
  ctx.roundRect(-50, -64, 100, 120, 14);
  ctx.fill();
  ctx.stroke();

  // Translucent dark crosshatch grid cutout
  ctx.fillStyle = ghost ? 'rgba(243, 236, 222, 0.35)' : 'rgba(243, 236, 222, 0.76)';
  ctx.beginPath();
  ctx.roundRect(-41, -54, 82, 100, 8);
  ctx.fill();

  ctx.strokeStyle = ghost ? 'rgba(32, 26, 21, 0.22)' : 'rgba(32, 26, 21, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let gx = -32; gx <= 32; gx += 12) {
    ctx.moveTo(gx, -54);
    ctx.lineTo(gx, 46);
  }
  for (let gy = -44; gy <= 40; gy += 12) {
    ctx.moveTo(-41, gy);
    ctx.lineTo(41, gy);
  }
  ctx.stroke();

  // Subtle top highlight along red rim
  if (!ghost) {
    ctx.strokeStyle = 'rgba(255, 240, 232, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -59);
    ctx.lineTo(36, -59);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSpeedArcs() {
  if (!state.swing || state.swing.t < SWAT_WINDUP || state.swing.t >= SWAT_WINDUP + SWAT_SWING) return;
  const u = (state.swing.t - SWAT_WINDUP) / SWAT_SWING;
  const sw = state.swing;
  const cx = sw.targetX + 40;
  const cy = sw.targetY + 35;

  ctx.save();
  ctx.strokeStyle = `rgba(32, 26, 21, ${(0.52 * Math.sin(u * Math.PI)).toFixed(3)})`;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const r = 108 + i * 24;
    ctx.lineWidth = 3 - i * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.35 + u * 0.45, 0.85 + u * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDust() {
  for (let i = 0; i < dust.length; i++) {
    const d = dust[i];
    if (!d.active) continue;
    const a = 1 - d.life / d.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCallout() {
  if (!state.callout) return;
  const c = state.callout;
  const u = c.life / c.maxLife;
  const scale = u < 0.14 ? easeOutBack(u / 0.14) : 1;
  const alpha = u > 0.78 ? (1 - u) / 0.22 : 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.translate(c.x, c.y);
  ctx.rotate(-0.14);
  ctx.scale(scale, scale);

  ctx.font = '800 22px "Mona Sans Var", sans-serif';
  const tw = ctx.measureText(c.text).width;
  ctx.fillStyle = '#fbf8f1';
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5 - 12, -20, tw + 24, 34, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = c.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(c.text, 0, -2);
  ctx.restore();
}

function render() {
  ctx.save();
  if (state.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * state.shake * 7, (Math.random() - 0.5) * state.shake * 7);
  }
  drawWall();
  drawSplats();
  drawFlyTrail();
  drawFly();
  drawSpeedArcs();

  // Motion-blur ghost frames trailing behind primary swatter during fast swat
  for (let i = 0; i < state.smearFrames.length; i++) {
    const f = state.smearFrames[i];
    const alpha = ((i + 1) / (state.smearFrames.length + 2)) * 0.42;
    drawSwatterShape(f.x, f.y, f.angle, f.lift, f.flex, alpha, true);
  }

  drawSwatterShape(state.swatX, state.swatY, state.swatAngle, state.lift, state.wireFlex, 1, false);
  drawDust();
  drawCallout();
  ctx.restore();
}

function seedReducedMotion() {
  state.flyAlive = false;
  state.swats = 1;
  state.hits = 1;
  updateStats();
  createSplat(width * 0.50, height * 0.48);
  splats[0].age = 1;
  state.swatX = width * 0.67;
  state.swatY = height * 0.59;
  state.callout = {
    text: 'SMACK!',
    x: width * 0.50 + 68,
    y: height * 0.48 - 58,
    life: 0.4,
    maxLife: 2,
    color: '#cc4429',
  };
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
