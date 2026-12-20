/**
 * Limbo lean under. The pointer's height carries the bamboo bar: high pointer, high bar, and
 * she walks tall beneath it; low pointer, low bar, and her spine folds into an impossible
 * back-arch that keeps her flower crown a hand's width under the bamboo. Carried past her
 * deepest arch, the bar brushes her crown: the crown drops and rolls along the sand, she falls
 * backward under dizzy stars, and the bar stays where it was brushed until the pointer climbs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEAN_MIN = 4; // her lean when the pointer is at the top of the beach
const LEAN_MAX = 82; // deepest back-lean in degrees
const LEAN0 = 0.22; // pointer height where the lean begins
const LEAN1 = 0.66; // pointer height that reaches the deepest lean; past it, the brush
const FOLLOW = 6; // how fast her spine chases the pointer
const BAR_FOLLOW = 7; // how fast the bamboo follows her crown
const CROWN_GAP = 14; // hand's width of sky kept between the crown and the bamboo
const FALL_T = 0.55; // seconds the knock-out fall takes
const FALL_LEAN = 20; // drawn spine lean once she is flat on the sand
const TOPPLE = 70; // degrees the fall rotates her about her feet
const GETUP_AT = 0.4; // pointer height below which she rises again
const WALK_IN = 2.2; // seconds she spends walking in when the page opens
const FLOOR_Y = 700;
const WALK_END = 860; // where the walk plants her under the bar
const BAR_X0 = 520;
const BAR_X1 = 1180;
const DEG = Math.PI / 180;
// ---------------------------------------------------------------------------------------------

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

// Skeleton of the dancer; the bar's ride height and the knock test read the same points.
function pose(x, leanDeg, walkPhase, walkAmp) {
  const ra = leanDeg * DEG;
  // The hips lead the arch: pushed forward past the feet, sinking as the knees bend
  const hip = [x + Math.sin(ra) * 18, FLOOR_Y - 148 + leanDeg * 0.52];
  const ta = leanDeg * 0.92 * DEG;
  const chest = [hip[0] - Math.sin(ta) * 118, hip[1] - Math.cos(ta) * 118];
  const ha = leanDeg * 1.18 * DEG;
  const headC = [chest[0] - Math.sin(ha) * 74, chest[1] - Math.cos(ha) * 74];
  const legs = [];
  for (let i = 0; i < 2; i++) {
    const sw = Math.sin(walkPhase + i * Math.PI) * walkAmp;
    const footX = x + sw * 30 + (i === 0 ? 14 : -13);
    const footY = FLOOR_Y - (i === 0 ? 0 : 3);
    const knee = [(hip[0] + footX) / 2 + 10 + leanDeg * 0.18, (hip[1] + footY) / 2 + 6];
    legs.push([knee, [footX, footY]]);
  }
  return { hip, chest, headC, legs, headTop: headC[1] - 31, chestTop: chest[1] - 16 };
}

// Bar heights the chips are calibrated against, taken from her own spine: over her standing
// crown, and touching it at the deepest arch.
const CROWN_TOP_TALL = pose(WALK_END, LEAN_MIN, 0, 0).headTop;
const BAR_Y_HIGH = CROWN_TOP_TALL - CROWN_GAP;
const BAR_Y_TOUCH = pose(WALK_END, LEAN_MAX, 0, 0).headTop - 2;

const stage = document.querySelector('.beach');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const elBar = document.querySelector('[data-bar]');
const elLean = document.querySelector('[data-lean]');
const elStatus = document.querySelector('[data-status]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const sceneX = (c) => c.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

function paintBG() {
  const r = seeded(17);
  sceneX(bgx);
  const vx0 = -OX / S;
  const vy0 = -OY / S;
  const vw = W / S;
  const vh = H / S;
  // Sunset sky
  const sky = bgx.createLinearGradient(0, 0, 0, 425);
  sky.addColorStop(0, '#ffd9a8');
  sky.addColorStop(0.55, '#ffb287');
  sky.addColorStop(1, '#e88a76');
  bgx.fillStyle = sky;
  bgx.fillRect(vx0, vy0, vw, Math.max(0, 425 - vy0));
  // Sun with a halo
  const halo = bgx.createRadialGradient(955, 372, 20, 955, 372, 150);
  halo.addColorStop(0, 'rgba(255,236,180,0.55)');
  halo.addColorStop(1, 'rgba(255,236,180,0)');
  bgx.fillStyle = halo;
  bgx.fillRect(805, 222, 300, 300);
  bgx.fillStyle = '#ffdf9e';
  bgx.beginPath();
  bgx.arc(955, 372, 58, 0, Math.PI * 2);
  bgx.fill();
  // Two gulls
  bgx.strokeStyle = 'rgba(90,50,40,0.5)';
  bgx.lineWidth = 2.4;
  [
    [350, 150],
    [420, 175],
  ].forEach(([x, y]) => {
    bgx.beginPath();
    bgx.moveTo(x - 12, y);
    bgx.quadraticCurveTo(x - 5, y - 8, x, y);
    bgx.quadraticCurveTo(x + 5, y - 8, x + 12, y);
    bgx.stroke();
  });
  // Palm silhouette at the right edge, behind the bar
  ctx_palm(bgx);
  // Sea band
  const sea = bgx.createLinearGradient(0, 425, 0, 500);
  sea.addColorStop(0, '#2e7f86');
  sea.addColorStop(1, '#3d9598');
  bgx.fillStyle = sea;
  bgx.fillRect(vx0, 425, vw, 75);
  bgx.fillStyle = 'rgba(255,230,192,0.5)';
  for (let i = 0; i < 9; i++) {
    bgx.fillRect(120 + r() * 1000, 436 + r() * 52, 40 + r() * 70, 3);
  }
  // Beach
  const sandg = bgx.createLinearGradient(0, 500, 0, 720);
  sandg.addColorStop(0, '#f2d3a2');
  sandg.addColorStop(0.12, '#ecc489');
  sandg.addColorStop(1, '#d9a468');
  bgx.fillStyle = sandg;
  bgx.fillRect(vx0, 500, vw, Math.max(0, vh - 500));
  bgx.fillStyle = 'rgba(255,240,205,0.65)';
  bgx.fillRect(vx0, 500, vw, 16);
  for (let i = 0; i < 110; i++) {
    const x = vx0 + r() * vw;
    const y = 516 + r() * Math.max(1, vh - 516);
    bgx.globalAlpha = 0.05 + r() * 0.08;
    bgx.fillStyle = r() > 0.5 ? '#8a6238' : '#ffe9bd';
    bgx.beginPath();
    bgx.arc(x, y, 1 + r() * 2, 0, Math.PI * 2);
    bgx.fill();
  }
  bgx.globalAlpha = 1;
  // Beach-grass tufts in the corners
  [
    [70, 706],
    [1210, 700],
    [190, 716],
  ].forEach(([x, y]) => {
    bgx.strokeStyle = '#a8813f';
    bgx.lineWidth = 2.5;
    bgx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = -0.5 - i * 0.14;
      bgx.beginPath();
      bgx.moveTo(x + i * 4 - 12, y);
      bgx.quadraticCurveTo(x + i * 4 - 12 + Math.cos(a) * 8, y - 22, x + i * 4 - 12 + Math.cos(a) * 18, y - 34);
      bgx.stroke();
    }
  });
}

function ctx_palm(g) {
  g.save();
  g.globalAlpha = 0.85;
  g.strokeStyle = '#6b3a3f';
  g.fillStyle = '#6b3a3f';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(1268, 470);
  g.quadraticCurveTo(1250, 330, 1216, 260);
  g.stroke();
  for (let i = 0; i < 5; i++) {
    const a = -2.6 + i * 0.5;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(1216, 260);
    g.quadraticCurveTo(1216 + Math.cos(a) * 55, 260 + Math.sin(a) * 38 - 12, 1216 + Math.cos(a) * 95, 260 + Math.sin(a) * 62 + 6);
    g.stroke();
  }
  g.restore();
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  bg.width = canvas.width;
  bg.height = canvas.height;
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
  paintBG();
}

// --- Pointer ----------------------------------------------------------------------------------
const ptr = { y: 0.08 }; // before any pointer is seen, the bar is carried high
const trackPointer = (e) => {
  ptr.y = clamp(e.clientY / Math.max(1, H), 0, 1);
};
window.addEventListener('pointermove', trackPointer);
window.addEventListener('mousemove', trackPointer);
window.addEventListener('pointerover', trackPointer);

// --- Round state -------------------------------------------------------------------------------
const round = { lean: LEAN_MIN, barY: BAR_Y_HIGH, topple: 0, knockedAt: null, fallBase: LEAN_MAX };

function drawDancer(x, leanDeg, toppleDeg, walkPhase, walkAmp, archHold) {
  const p = pose(x, leanDeg, walkPhase, walkAmp);
  ctx.save();
  if (toppleDeg > 0.2) {
    ctx.translate(x, FLOOR_Y);
    ctx.rotate(-toppleDeg * DEG);
    ctx.translate(-x, -FLOOR_Y);
  }
  const skin = '#5a2f28';
  const skirt = '#7c3648';
  ctx.lineCap = 'round';
  // Legs, knees bowing forward as the hips sink
  ctx.strokeStyle = skin;
  p.legs.forEach(([knee, foot], i) => {
    ctx.lineWidth = i === 0 ? 17 : 15;
    ctx.beginPath();
    ctx.moveTo(p.hip[0], p.hip[1] + 6);
    ctx.quadraticCurveTo(knee[0], knee[1], foot[0], foot[1]);
    ctx.stroke();
    ctx.fillStyle = '#3f1f1a';
    ctx.beginPath();
    ctx.ellipse(foot[0] + 7, foot[1] - 3, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  // Skirt
  ctx.fillStyle = skirt;
  const sa = leanDeg * 0.92 * DEG;
  const sway = walkAmp > 0 ? Math.sin(walkPhase) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(p.hip[0] - 24, p.hip[1] - 26);
  ctx.quadraticCurveTo(p.hip[0] - 46 + Math.sin(sa) * 30, p.hip[1] + 44, p.hip[0] - 30 + Math.sin(sa) * 40 + sway, p.hip[1] + 58);
  ctx.lineTo(p.hip[0] + 34 + sway, p.hip[1] + 58);
  ctx.quadraticCurveTo(p.hip[0] + 44, p.hip[1] + 20, p.hip[0] + 24, p.hip[1] - 26);
  ctx.closePath();
  ctx.fill();
  // Torso, the arch bending through the back
  ctx.strokeStyle = skin;
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(p.hip[0], p.hip[1] - 16);
  ctx.quadraticCurveTo(
    (p.hip[0] + p.chest[0]) / 2 - Math.sin(sa) * 14 - 10,
    (p.hip[1] + p.chest[1]) / 2,
    p.chest[0],
    p.chest[1]
  );
  ctx.stroke();
  // Arms: out and swinging for balance on the walk, sweeping back over her head in the arch
  const arch = Math.max(sstep(10, 58, leanDeg), archHold);
  ctx.lineWidth = 12;
  [-1, 1].forEach((side) => {
    const swing = walkAmp > 0 ? Math.sin(walkPhase + (side > 0 ? 0 : Math.PI)) * 26 * (1 - arch) : 0;
    const aa = (lerp(side * 58, -96 - side * 9, arch) + swing) * DEG;
    const sx = p.chest[0] + side * 7;
    const sy = p.chest[1] + 4;
    const hx = sx + Math.sin(aa) * 66;
    const hy = sy + Math.cos(aa) * 66;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + hx) / 2 + side * (10 + arch * 8), (sy + hy) / 2 - 7, hx, hy);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });
  // Neck and head
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(p.chest[0], p.chest[1]);
  ctx.lineTo(p.headC[0], p.headC[1]);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(p.headC[0], p.headC[1], 21, 0, Math.PI * 2);
  ctx.fill();
  // Hair swept back with the arch
  ctx.fillStyle = '#2a1410';
  ctx.beginPath();
  ctx.arc(p.headC[0], p.headC[1], 21, (-60 + leanDeg) * DEG, (200 + leanDeg) * DEG);
  ctx.fill();
  // Flower crown
  drawCrown(p.headC, leanDeg * 1.15, crownMode === 'on');
  // Rim light along the sun side
  ctx.strokeStyle = 'rgba(255,210,160,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.headC[0], p.headC[1], 21, (-140 + leanDeg * 0.5) * DEG, (-30 + leanDeg * 0.5) * DEG);
  ctx.stroke();
  ctx.restore();
  // Report the head position in world space (the fall rotates everything about the feet)
  if (toppleDeg > 0.2) {
    const a = -toppleDeg * DEG;
    const dx = p.headC[0] - x;
    const dy = p.headC[1] - FLOOR_Y;
    p.headC = [x + dx * Math.cos(a) - dy * Math.sin(a), FLOOR_Y + dx * Math.sin(a) + dy * Math.cos(a)];
  }
  return p;
}

function drawCrown(headC, headLean, attached) {
  if (!attached && crownMode !== 'on') return;
  const base = (-150 + headLean * 0.5) * DEG;
  ctx.save();
  ctx.translate(headC[0], headC[1]);
  ctx.rotate(headLean * 0.6 * DEG);
  ctx.strokeStyle = '#d9556f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 23, base, base + 2.3);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = base + 0.18 + i * 0.38;
    const fx = Math.cos(a) * 24;
    const fy = Math.sin(a) * 24;
    ctx.fillStyle = '#ff6b8f';
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(pa) * 4.6, fy + Math.sin(pa) * 4.6, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Crown state machine: on the head, flying off, rolling on the sand, at rest, returning.
let crownMode = 'on';
let crown = { x: 0, y: 0, vx: 0, vy: 0, t0: 0, fromX: 0, fromY: 0 };
let dust = [];
let dustT0 = -10;

function spawnDust(x, y) {
  const r = seeded(29);
  dust = [];
  for (let i = 0; i < 12; i++) {
    dust.push({
      dx: (r() - 0.5) * 150,
      dy: -(10 + r() * 60),
      size: 9 + r() * 16,
      delay: i * 0.015,
      life: 0.9 + r() * 0.7,
    });
  }
  dustT0 = performance.now() / 1000;
  dustX = x;
  dustY = y;
}
let dustX = 0;
let dustY = 0;

function drawDust(now) {
  const age0 = now - dustT0;
  if (age0 < 0 || age0 > 1.8) return;
  for (const d of dust) {
    const age = age0 - d.delay;
    if (age < 0 || age > d.life) continue;
    const k = age / d.life;
    const e = 1 - (1 - k) * (1 - k);
    const x = dustX + d.dx * e;
    const y = dustY + d.dy * e;
    const r = d.size * (0.7 + k * 1.1);
    const a = (1 - k) * 0.7;
    ctx.fillStyle = `rgba(190,146,96,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function star(x, y, r, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.restore();
}

function drawBar(y) {
  // Stanchions
  [BAR_X0 + 20, BAR_X1 - 20].forEach((sx) => {
    ctx.strokeStyle = '#7c5a38';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 26, FLOOR_Y);
    ctx.lineTo(sx, y + 8);
    ctx.moveTo(sx + 26, FLOOR_Y);
    ctx.lineTo(sx, y + 8);
    ctx.stroke();
    ctx.fillStyle = '#5d4126';
    ctx.beginPath();
    ctx.arc(sx, y + 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(107,86,54,0.2)';
    ctx.beginPath();
    ctx.ellipse(sx, FLOOR_Y + 3, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  // Bamboo bar with nodes
  const g = ctx.createLinearGradient(0, y, 0, y + 9);
  g.addColorStop(0, '#e2b269');
  g.addColorStop(1, '#c1914c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(BAR_X0, y, BAR_X1 - BAR_X0, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(122,82,38,0.75)';
  for (let x = BAR_X0 + 90; x < BAR_X1 - 40; x += 130) ctx.fillRect(x, y, 3.5, 9);
}

function drawCrownAt(x, y, rotv) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotv);
  ctx.strokeStyle = '#d9556f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22, Math.PI, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + 0.2 + i * 0.37;
    const fx = Math.cos(a) * 23;
    const fy = Math.sin(a) * 23;
    ctx.fillStyle = '#ff6b8f';
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(pa) * 4.4, fy + Math.sin(pa) * 4.4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- Frame ------------------------------------------------------------------------------------
let last = -1;
let lastRead = '';

function frame(nowMs) {
  const now = nowMs / 1000;
  // Wall-clock step, capped generously: under the gate's software rendering the page can run
  // at a few frames a second, and her chase must keep to the wall clock, not the frame count
  const dt = last < 0 ? 0.016 : Math.min(0.5, now - last);
  last = now;
  const t = now;

  // Walk-in when the page opens; she stays planted under the bar afterwards
  const walkT = clamp(t / WALK_IN, 0, 1);
  const x = lerp(700, WALK_END, sstep(0, WALK_IN, t));
  const walkAmp = walkT < 1 ? 1 : 0;
  const walkPhase = now * 7;

  // The pointer's height is the bar she must clear: her spine chases the least arch that works
  const target = lerp(LEAN_MIN, LEAN_MAX, sstep(LEAN0, LEAN1, ptr.y));
  if (round.knockedAt !== null && t - round.knockedAt >= FALL_T && ptr.y < GETUP_AT) {
    // The pointer climbs again: she rises, and the crown comes back to her
    round.knockedAt = null;
    round.lean = FALL_LEAN;
    crownMode = 'return';
    crown.t0 = t;
  }
  if (round.knockedAt === null) {
    round.lean += (target - round.lean) * Math.min(1, dt * FOLLOW);
    if (t > 0.5 && target >= LEAN_MAX - 0.5 && round.lean >= LEAN_MAX - 2.5) {
      // The bar, carried past her deepest arch, brushes her crown
      round.knockedAt = t;
      round.fallBase = round.lean;
      round.barY += 12; // the brush itself: the bar presses onto the crown it knocked
      crownMode = 'fly';
      crown.t0 = t;
      const p = pose(x, round.lean, walkPhase, walkAmp);
      crown.fromX = p.headC[0];
      crown.fromY = p.headC[1];
      crown.vx = -26;
      crown.vy = -150;
      spawnDust(x, FLOOR_Y - 8);
    }
  }
  const isDown = round.knockedAt !== null;
  const fallK = isDown ? clamp((t - round.knockedAt) / FALL_T, 0, 1) : 0;
  const leanDrawn = isDown ? lerp(round.fallBase, FALL_LEAN, fallK * fallK) : round.lean;
  const toppleTarget = isDown ? TOPPLE * fallK * fallK : 0;
  round.topple += (toppleTarget - round.topple) * Math.min(1, dt * 7);

  // The bamboo rides a hand's width above her crown; once it has brushed her it stops
  if (!isDown) {
    const p = pose(x, leanDrawn, walkPhase, walkAmp);
    const bob = Math.sin(t * 1.7) * 2.5;
    round.barY += (p.headTop - CROWN_GAP - bob - round.barY) * Math.min(1, dt * BAR_FOLLOW);
  }
  const barY = round.barY;

  // Draw
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  sceneX(ctx);
  // Shimmer drifting on the sea
  ctx.strokeStyle = 'rgba(255,230,192,0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const sx = ((t * (14 + i * 5) + i * 300) % 1300) - 60;
    ctx.beginPath();
    ctx.moveTo(sx, 448 + i * 13);
    ctx.lineTo(sx + 60, 448 + i * 13);
    ctx.stroke();
  }

  const headRef = drawDancer(x, leanDrawn, round.topple, walkPhase, walkAmp, isDown ? 1 : 0);
  drawBar(barY);

  // Crown outside the dancer transform once it has dropped: flying, rolling, at rest, returning
  if (crownMode === 'fly') {
    const age = t - crown.t0;
    const cx = crown.fromX + crown.vx * age;
    const cy = crown.fromY + crown.vy * age + 450 * age * age;
    if (cy >= 672) {
      crownMode = 'roll';
      crown.x = cx;
      crown.t0 = t;
    } else {
      drawCrownAt(cx, cy, age * 5);
    }
  } else if (crownMode === 'roll') {
    const k = clamp((t - crown.t0) / 0.7, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    if (k >= 1) {
      crownMode = 'sand';
      crown.x += 52;
      crown.y = 672;
    } else {
      drawCrownAt(crown.x + 52 * e, 672, Math.PI / 2 + e * 2.6);
    }
  } else if (crownMode === 'sand') {
    drawCrownAt(crown.x, crown.y, Math.PI / 2 + 2.6);
  } else if (crownMode === 'return') {
    const k = clamp((t - crown.t0) / 0.45, 0, 1);
    if (k >= 1) crownMode = 'on';
    else {
      drawCrownAt(
        lerp(crown.x, headRef.headC[0], k),
        lerp(crown.y, headRef.headC[1], k),
        lerp(Math.PI / 2 + 2.6, 0, k)
      );
    }
  }

  // Dizzy stars over the fallen dancer
  if (isDown) {
    const hx = headRef.headC[0];
    const hy = headRef.headC[1] - 34;
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * 2.1;
      star(hx + Math.cos(a) * 30, hy + Math.sin(a) * 10, 6.5, a);
    }
  }

  // Readouts agree with the drawing: the chip's lean is the spine's true angle from vertical
  const cm = Math.max(40, Math.round(155 - ((barY - BAR_Y_HIGH) * 100) / (BAR_Y_TOUCH - BAR_Y_HIGH)));
  const st = isDown ? 'KNOCKED OUT' : round.lean > 22 ? 'LEANING' : 'WALKING';
  const read = `${cm}|${Math.round(leanDrawn + round.topple)}|${st}`;
  if (read !== lastRead) {
    const [bar, leanR, status] = read.split('|');
    elBar.textContent = `${bar} CM`;
    elLean.textContent = `${leanR}°`;
    elStatus.textContent = status;
    lastRead = read;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
frame(performance.now());
