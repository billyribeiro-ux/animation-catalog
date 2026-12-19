/**
 * Tron light-cycle walls. The pointer steers the cyan cycle: it turns at a limited rate, so
 * its orbit radius falls out of its speed, and every metre it crosses turns to glowing wall.
 * An amber rival runs a scripted duel — it enters the grid, walls three sides of a cage around
 * you, then cuts the last corner short and bursts against its own light: the burst shatters the
 * wall it was laying (a glowing gap with ember ends), throws sixty-plus shards across the grid
 * and washes the cells around it in light, and the player bolts out through the gap. A cycle
 * shatters when its travel segment crosses any wall, its own included; the script is scaled to
 * the viewport so the choreography lands the same way at any size.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_STEP = 44;
const CYAN_SPEED = 360; // px/s the player's cycle cruises at
const TURN_RATE = 5.5; // rad/s; orbit radius = speed / TURN_RATE
const ORBIT_SPEED = 115; // px/s while circling the pointer
const PROBE_LEN = 95; // px of lookahead for wall avoidance
const PROBE_CLEAR = 60; // px of clearance the whisker asks for
const RIVAL_T0 = 0.02; // seconds after load the rival enters the grid
// The closing leg is slowed to a menacing creep: the cage shuts late enough that the burst
// lands between the gate's second and third captures, so frame 2 catches the rival still
// closing and frame 3 the shatter itself.
const RIVAL_LEG_SPEEDS = [520, 1050, 1050, 1050, 400];
const SHARD_COUNT = 84; // shards the burst throws, fanned outward (sixty-plus stay in frame)
const ESCAPE_SPEED = 430; // px/s the player's cycle bolts through the torn gap (radius 78 px)
const ESCAPE_TIME = 1.5; // seconds the scripted escape runs after the burst
const WASH_LIFE = 1.15; // seconds the blast's light wash holds over the grid around it
const RIVAL_WAYPOINTS = [
  { x: 1270, y: 110 },
  { x: 860, y: 310 },
  { x: 340, y: 320 },
  { x: 340, y: 560 },
  { x: 700, y: 560 },
  { x: 770, y: 300 },
];
const SHARD_LIFE = 1.6; // seconds the burst's shrapnel stays lit
const WALL_EDGE = 6; // arena inset the walls count as a boundary
// ---------------------------------------------------------------------------------------------

const COLORS = {
  C: { core: '#3ae0ff', glow: 'rgba(53,224,255,0.42)', halo: 'rgba(53,224,255,0.15)', hot: 'rgba(235,250,255,0.85)' },
  A: { core: '#ffb43a', glow: 'rgba(255,176,40,0.42)', halo: 'rgba(255,176,40,0.14)', hot: 'rgba(255,240,214,0.9)' },
};

const arena = document.querySelector('[data-arena]');
const canvas = document.querySelector('[data-grid]');
const ctx = canvas.getContext('2d');
const elAgain = document.querySelector('[data-again]');

let W = 1;
let H = 1;
let clock0 = null;
let lastT = 0;
let gridLayer = null;
let glowCyan = null;
let glowAmber = null;
let bloom = null;
let pointer = { x: 0, y: 0 };
let hasPointer = false;
let cyan = null;
let rival = null;
let shards = [];
let flash = null;

const rad = d => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = a => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

// --- Setup ------------------------------------------------------------------------------------

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildGridLayer();
  buildSprites();
  buildRival();
}

function buildGridLayer() {
  gridLayer = document.createElement('canvas');
  gridLayer.width = Math.round(W * Math.min(window.devicePixelRatio || 1, 1.5));
  gridLayer.height = Math.round(H * Math.min(window.devicePixelRatio || 1, 1.5));
  const c = gridLayer.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#04060b';
  c.fillRect(0, 0, W, H);
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = pass ? 'rgba(92,138,208,0.38)' : 'rgba(70,112,180,0.26)';
    c.lineWidth = 1;
    c.beginPath();
    for (let x = GRID_STEP, k = 0; x < W; x += GRID_STEP, k++) {
      if ((k % 4 === 3) !== !!pass) continue;
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, H);
    }
    for (let y = GRID_STEP, k = 0; y < H; y += GRID_STEP, k++) {
      if ((k % 4 === 3) !== !!pass) continue;
      c.moveTo(0, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    c.stroke();
  }
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(1,3,8,0)');
  v.addColorStop(1, 'rgba(1,3,8,0.62)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

function buildSprites() {
  const mk = (inner, outer) => {
    const s = 128;
    const cv = document.createElement('canvas');
    cv.width = s;
    cv.height = s;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.4, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    return cv;
  };
  glowCyan = mk('rgba(120,235,255,0.85)', 'rgba(53,224,255,0.30)');
  glowAmber = mk('rgba(255,220,150,0.85)', 'rgba(255,176,40,0.30)');
  bloom = mk('rgba(255,240,215,0.9)', 'rgba(255,176,40,0.35)');
}

function buildRival() {
  const sx = W / 1280;
  const sy = H / 720;
  const s = Math.min(sx, sy);
  const spawn = { x: RIVAL_WAYPOINTS[0].x * sx, y: RIVAL_WAYPOINTS[0].y * sy };
  const pts = [spawn];
  const legs = [];
  let prev = spawn;
  let acc = RIVAL_T0;
  for (let i = 1; i < RIVAL_WAYPOINTS.length; i++) {
    const wp = { x: RIVAL_WAYPOINTS[i].x * sx, y: RIVAL_WAYPOINTS[i].y * sy };
    const len = Math.hypot(wp.x - prev.x, wp.y - prev.y);
    const dur = len / (RIVAL_LEG_SPEEDS[i - 1] * s);
    legs.push({ ax: prev.x, ay: prev.y, bx: wp.x, by: wp.y, t0: acc, dur });
    acc += dur;
    pts.push(wp);
    prev = wp;
  }
  rival = { pts, legs, pos: spawn, heading: 0, dead: false, breakLast: false, diedAt: 0, escapeUntil: 0, color: 'A' };
  // Escape geography for the scripted duel: a staging point held well clear of the closing leg
  // (the player waits there while the trap shuts) and an exit point beyond the torn wall, far
  // enough out that the escape can curve onto it from any heading the orbit hands over.
  const closeLeg = legs[legs.length - 1];
  const midX = (closeLeg.ax + closeLeg.bx) / 2;
  const midY = (closeLeg.ay + closeLeg.by) / 2;
  const legLen = Math.hypot(closeLeg.bx - closeLeg.ax, closeLeg.by - closeLeg.ay) || 1;
  const nx = -(closeLeg.by - closeLeg.ay) / legLen;
  const ny = (closeLeg.bx - closeLeg.ax) / legLen;
  const cxa = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cya = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const inward = (midX + nx * 10 - cxa) ** 2 + (midY + ny * 10 - cya) ** 2
    < (midX - nx * 10 - cxa) ** 2 + (midY - ny * 10 - cya) ** 2 ? 1 : -1;
  rival.stage = { x: midX + nx * inward * 110, y: midY + ny * inward * 110 };
  rival.exit = { x: midX - nx * inward * 250, y: midY - ny * inward * 250 };
}

function buildCyan() {
  const spawn = { x: W * 0.055, y: H * 0.83 };
  const heading = Math.atan2(H / 2 - spawn.y, W / 2 - spawn.x);
  cyan = { pos: { ...spawn }, heading, pts: [{ ...spawn }], lastHeading: heading, dead: false, color: 'C' };
}

function reset() {
  shards = [];
  flash = null;
  buildRival();
  buildCyan();
  elAgain.classList.remove('on');
}

// --- Walls and collisions ---------------------------------------------------------------------

// The trail a cycle has actually laid: waypoints only count once the rival has passed them.
// A dead rival's trail freezes at the instant it burst — otherwise the leg it died on would
// quietly complete itself a moment later and the torn gap would seal shut again.
function trailPts(cy) {
  if (cy === rival) {
    const tRef = rival.dead ? rival.diedAt : lastT;
    const pts = [rival.pts[0]];
    for (const leg of rival.legs) {
      if (tRef >= leg.t0 + leg.dur) pts.push({ x: leg.bx, y: leg.by });
      else break;
    }
    pts.push(rival.pos);
    return pts;
  }
  const pts = cy.pts.slice();
  pts.push(cy.pos);
  return pts;
}

function wallSegs() {
  const segs = [];
  for (const cy of [cyan, rival]) {
    const pts = trailPts(cy);
    let n = pts.length - 1;
    // The segment a cycle burst on shatters with it: no wall, just a gap others can ride through.
    if (cy.dead && cy.breakLast) n -= 1;
    for (let i = 0; i < n; i++) {
      segs.push({ x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y, cycle: cy, k: i, n });
    }
  }
  return segs;
}

function distPtSeg(p, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  const u = len2 ? clamp(((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2, 0, 1) : 0;
  return Math.hypot(p.x - (s.x1 + u * dx), p.y - (s.y1 + u * dy));
}

// Proper intersection only: shared endpoints are how a trail grows, not a crash.
function segInt(p1, p2, s) {
  const d1x = p2.x - p1.x;
  const d1y = p2.y - p1.y;
  const d2x = s.x2 - s.x1;
  const d2y = s.y2 - s.y1;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((s.x1 - p1.x) * d2y - (s.y1 - p1.y) * d2x) / denom;
  const u = ((s.x1 - p1.x) * d1y - (s.y1 - p1.y) * d1x) / denom;
  if (t < 0.02 || t > 0.98 || u < 0.001 || u > 0.999) return null;
  return { x: p1.x + t * d1x, y: p1.y + t * d1y };
}

// ownMode: 'none' ignores this cycle's own trail (while orbiting), 'tail' ignores only the
// few segments the bike hangs from (while chasing, so it steers around its older walls).
function nearWall(self, p, r, ownMode) {
  for (const s of wallSegs()) {
    if (s.cycle === self) {
      if (ownMode === 'none') continue;
      if (s.k >= s.n - 3) continue;
    }
    if (distPtSeg(p, s) < r) return true;
  }
  if (p.x < WALL_EDGE + r || p.x > W - WALL_EDGE - r || p.y < WALL_EDGE + r || p.y > H - WALL_EDGE - r) return true;
  return false;
}

// ownLethal: the scripted rival dies on its own light; the player's cycle is spared its own
// trail so a fast pointer move never ends the demo, but rival walls and the boundary still shatter it.
function crashCheck(cy, prev, cur, ownLethal) {
  if (Math.hypot(cur.x - prev.x, cur.y - prev.y) < 0.5) return false;
  const E = WALL_EDGE;
  if (cur.x < E || cur.x > W - E || cur.y < E || cur.y > H - E) {
    shatter(cy, { x: clamp(cur.x, E, W - E), y: clamp(cur.y, E, H - E) });
    return true;
  }
  for (const s of wallSegs()) {
    if (s.cycle === cy) {
      if (!ownLethal) continue;
      if (s.k >= s.n - 1) continue;
    }
    const hit = segInt(prev, cur, s);
    if (hit) {
      shatter(cy, hit);
      return true;
    }
  }
  return false;
}

function shatter(cy, at) {
  cy.dead = true;
  cy.diedAt = lastT;
  cy.breakLast = true; // the wall being laid shatters with its rider, tearing the cage open
  cy.pos = { x: at.x, y: at.y };
  flash = { x: at.x, y: at.y, t0: lastT };
  const col = COLORS[cy.color];
  // Sixty-plus large shards, fanned evenly outward so the burst reads across the whole grid.
  // Speeds stay under the escape of the frame edge, so the fan is still on the grid a beat later.
  for (let i = 0; i < SHARD_COUNT; i++) {
    const a = (i / SHARD_COUNT) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 200 + Math.random() * 440;
    shards.push({
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      size: 6 + Math.random() * 8,
      born: lastT,
      color: col.core,
      glow: cy.color === 'C' ? glowCyan : glowAmber,
      white: Math.random() < 0.4,
    });
  }
  if (cy === rival && !cyan.dead) rival.escapeUntil = lastT + ESCAPE_TIME;
  if (cy === cyan) elAgain.classList.add('on');
}

// --- Simulation -------------------------------------------------------------------------------

function rivalPos(t) {
  if (t < RIVAL_T0) return null;
  for (const leg of rival.legs) {
    if (t < leg.t0 + leg.dur) {
      const u = clamp((t - leg.t0) / leg.dur, 0, 1);
      return {
        x: leg.ax + (leg.bx - leg.ax) * u,
        y: leg.ay + (leg.by - leg.ay) * u,
        heading: Math.atan2(leg.by - leg.ay, leg.bx - leg.ax),
      };
    }
  }
  const last = rival.legs[rival.legs.length - 1];
  return { x: last.bx, y: last.by, heading: Math.atan2(last.by - last.ay, last.bx - last.ax) };
}

function stepCyan(t, dt) {
  if (cyan.dead) return;
  // Scripted duel beats: while the rival runs its closing leg the player holds a point well
  // clear of the wall being laid (a proportional creep that can never slingshot into a wall);
  // once the rival bursts, the player bolts for the exit beyond the torn wall — far enough
  // away to curve onto from any heading the hold hands over.
  const closing = !rival.dead && t >= rival.legs[rival.legs.length - 1].t0;
  const escaping = rival.dead && t < rival.escapeUntil;
  const target = closing
    ? rival.stage
    : escaping ? rival.exit
    : hasPointer ? pointer : { x: W / 2, y: H / 2 };
  const d = Math.hypot(target.x - cyan.pos.x, target.y - cyan.pos.y);
  let desired;
  let speed;
  if (escaping) {
    desired = Math.atan2(target.y - cyan.pos.y, target.x - cyan.pos.x);
    // Until roughly lined up with the exit, turn at cruise speed: a hard U-turn at full bolt
    // speed would swing the player into the walls it is fleeing along.
    const err = Math.abs(norm(desired - cyan.heading));
    speed = err > Math.PI / 2 ? ORBIT_SPEED : ESCAPE_SPEED;
  } else if (closing) {
    speed = clamp(d * 1.2, 25, 180);
    // On station: keep the nose aimed out through the coming gap, so the escape launches aligned.
    desired = d <= 30
      ? Math.atan2(rival.exit.y - cyan.pos.y, rival.exit.x - cyan.pos.x)
      : Math.atan2(target.y - cyan.pos.y, target.x - cyan.pos.x);
  } else if (d > 70) {
    desired = Math.atan2(target.y - cyan.pos.y, target.x - cyan.pos.x);
    speed = CYAN_SPEED;
  } else if (d > 34) {
    desired = Math.atan2(target.y - cyan.pos.y, target.x - cyan.pos.x);
    speed = ORBIT_SPEED + ((d - 34) / 36) * (CYAN_SPEED - ORBIT_SPEED);
  } else {
    desired = cyan.heading + Math.PI / 2;
    speed = ORBIT_SPEED;
  }
  // Whisker avoidance. While holding or escaping the player ignores its own trail (the hold
  // sits inside the ring it just laid, and that trail is never lethal to the player's cycle);
  // while chasing it keeps clear of its older walls, so breaking out of an orbit steers around
  // the ring it just laid.
  const ownMode = escaping || closing || d <= 70 ? 'none' : 'tail';
  const probe = { x: cyan.pos.x + Math.cos(desired) * PROBE_LEN, y: cyan.pos.y + Math.sin(desired) * PROBE_LEN };
  if (nearWall(cyan, probe, PROBE_CLEAR, ownMode)) {
    const left = { x: cyan.pos.x + Math.cos(desired + 0.85) * PROBE_LEN, y: cyan.pos.y + Math.sin(desired + 0.85) * PROBE_LEN };
    const right = { x: cyan.pos.x + Math.cos(desired - 0.85) * PROBE_LEN, y: cyan.pos.y + Math.sin(desired - 0.85) * PROBE_LEN };
    const clearL = !nearWall(cyan, left, PROBE_CLEAR, ownMode);
    const clearR = !nearWall(cyan, right, PROBE_CLEAR, ownMode);
    if (clearL && !clearR) desired += 0.85;
    else if (clearR && !clearL) desired -= 0.85;
    else if (!clearL && !clearR) desired += Math.PI * 0.6;
    else desired += 0.85;
  }
  const maxTurn = TURN_RATE * dt;
  cyan.heading = norm(cyan.heading + clamp(norm(desired - cyan.heading), -maxTurn, maxTurn));
  const prev = { ...cyan.pos };
  cyan.pos = {
    x: cyan.pos.x + Math.cos(cyan.heading) * speed * dt,
    y: cyan.pos.y + Math.sin(cyan.heading) * speed * dt,
  };
  const last = cyan.pts[cyan.pts.length - 1];
  if (Math.hypot(cyan.pos.x - last.x, cyan.pos.y - last.y) > 42 || Math.abs(norm(cyan.heading - cyan.lastHeading)) > 0.14) {
    cyan.pts.push({ ...cyan.pos });
    cyan.lastHeading = cyan.heading;
  }
  crashCheck(cyan, prev, cyan.pos, false);
}

function stepRival(t) {
  if (rival.dead) return;
  const rp = rivalPos(t);
  if (!rp) return;
  const prev = { ...rival.pos };
  rival.pos = { x: rp.x, y: rp.y };
  rival.heading = rp.heading;
  crashCheck(rival, prev, rp, true);
}

function step(t, dt) {
  stepRival(t);
  stepCyan(t, dt);
  const drag = Math.exp(-1.2 * dt);
  for (const s of shards) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= drag;
    s.vy *= drag;
    s.rot += s.vr * dt;
  }
  shards = shards.filter(s => t - s.born < SHARD_LIFE);
}

// --- Rendering --------------------------------------------------------------------------------

function drawTrail(cy) {
  const pts = trailPts(cy);
  if (pts.length < 2) return;
  const col = COLORS[cy.color];
  // A shattered segment leaves a wide gap: draw the trail up to the tear, then ember the ends.
  const broken = cy.dead && cy.breakLast;
  const drawn = broken ? pts.length - 1 : pts.length;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < drawn; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = col.halo;
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.strokeStyle = col.glow;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = col.core;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.strokeStyle = col.hot;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (!cy.dead) {
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (broken) {
    for (const p of [pts[pts.length - 2], pts[pts.length - 1]]) {
      const flicker = 0.7 + 0.3 * Math.sin(lastT * 23 + p.x * 0.07);
      ctx.globalAlpha = flicker;
      ctx.drawImage(cy.color === 'C' ? glowCyan : glowAmber, p.x - 27, p.y - 27, 54, 54);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6e2';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawBike(cy) {
  if (cy.dead) return;
  const { x, y } = cy.pos;
  ctx.drawImage(cy.color === 'C' ? glowCyan : glowAmber, x - 30, y - 30, 60, 60);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(cy.heading);
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fillStyle = '#f4fbff';
  ctx.fill();
  ctx.strokeStyle = COLORS[cy.color].core;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (gridLayer) ctx.drawImage(gridLayer, 0, 0, W, H);
  // The blast's light wash: a slow warm pool over the grid cells around the burst point. The
  // wash owns the flash's lifetime; the bright pop below is only its first 0.4 s.
  if (flash) {
    const age = t - flash.t0;
    if (age >= WASH_LIFE) flash = null;
    else {
      const k = 1 - age / WASH_LIFE;
      const r = 150 + age * 260;
      const wash = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, r);
      wash.addColorStop(0, `rgba(255,216,150,${0.4 * k})`);
      wash.addColorStop(0.55, `rgba(255,176,64,${0.18 * k})`);
      wash.addColorStop(1, 'rgba(255,176,64,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = wash;
      ctx.fillRect(flash.x - r, flash.y - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  drawTrail(rival);
  drawTrail(cyan);
  drawBike(rival);
  drawBike(cyan);
  for (const s of shards) {
    const k = 1 - (t - s.born) / SHARD_LIFE;
    const alpha = clamp(k / 0.3, 0, 1);
    ctx.globalAlpha = alpha * 0.5;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(s.glow, s.x - 19, s.y - 19, 38, 38);
    ctx.globalCompositeOperation = 'source-over';
    // Streak trail: the shard smears back along its velocity.
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = s.white ? '#ffffff' : s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.075, s.y - s.vy * 0.075);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = s.white ? '#ffffff' : s.color;
    ctx.fillRect(-s.size / 2, -s.size * 0.31, s.size, s.size * 0.62);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (flash && t - flash.t0 < 0.4) {
    const age = t - flash.t0;
    ctx.globalAlpha = 1 - age / 0.4;
    ctx.drawImage(bloom, flash.x - 80, flash.y - 80, 160, 160);
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, 12 + age * 380, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,242,216,0.9)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// --- Loop -------------------------------------------------------------------------------------

function frame(ts) {
  if (clock0 === null) clock0 = ts / 1000;
  const t = ts / 1000 - clock0;
  const dt = clamp(t - lastT, 0.001, 0.08);
  lastT = t;
  step(t, dt);
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', e => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  hasPointer = true;
});
window.addEventListener('pointerdown', () => {
  if (cyan.dead) reset();
});
window.addEventListener('resize', layout);

layout();
buildCyan();
requestAnimationFrame(frame);
