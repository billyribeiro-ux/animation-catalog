/**
 * Kangaroo hop trail. The roo reads the pointer's last positions and takes them
 * one ballistic hop at a time: a gathering crouch, a stretched launch, tucked
 * feet over the arc, a heavy landing that throws dust, and a tail swinging the
 * other way as honest counterweight. Hops retarget the live pointer mid-air, so
 * the roo always lands where the pointer last was, and every pose is a pure
 * function of the time since its phase began.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRIGGER = 70;          // px: closer than this the roo holds still
const CROUCH = 0.06;         // s gathered before launch
const READY_CROUCH = 0.3;    // s of the first, alarmed crouch when the pointer appears
const HOP_BASE = 0.5;        // s of flight for a short hop
const HOP_PER_PX = 1 / 700;  // extra flight seconds per px of travel
const HOP_MAX = 0.9;         // longest flight
const CHASE_CAP = 0.7;       // flight cap while the pointer is still moving
const MOVE_LINGER = 0.14;    // s after a pointer move that still counts as moving
const ARC_PER_PX = 0.52;     // arc height per px of travel
const ARC_MIN = 54;
const ARC_MAX = 207;
const BOUNCE_EVERY = 2.4;    // s between idle in-place bounces
const BOUNCE_DUR = 0.4;      // s of an idle bounce
const BOUNCE_ARC = 39;       // arc height of an idle bounce
const TRAIL_LIFE = 1.4;      // s the dotted trail of a hop stays
const DUST_LIFE = 0.95;      // s a dust puff lives at full strength
const LAND_RECOVER = 0.24;   // s of landing squash
const SEED = 11;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('#stage');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hopsEl = document.querySelector('[data-hops]');
const lastEl = document.querySelector('[data-last]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const BODY = '#c9703f';
const SHADE = '#b05e32';
const DARK = '#7e4222';
const BELLY = '#f0dfc0';
const INNER = '#e8a9a0';
const INK = '#2c1c12';

let W = 8;
let H = 8;
let groundY = 8;
let rooScale = 1;
let compact = false;
let skyGrad = null;
let groundGrad = null;
let speckles = [];
let tufts = [];
let mesas = [];
let now = 0;
let seed = SEED;

const roo = { x: 0, y: 0, facing: 1, phase: 'idle', t0: 0, from: null, dur: 1, arc: 60, landT: -9, placed: false, goal: null, count: true, ready: false, bounce: false, lastBounce: 0 };
const pointer = { x: 0, y: 0, has: false, lastMove: 0 };
let readyHopDone = false;
let trail = [];
let dust = [];
let hops = 0;
let prevX = 0;
let prevY = 0;
let vx = 0;
let vy = 0;
let tailAng = 0.6;

const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Where the roo may stand: fully inside the frame at every size.
function goalPoint() {
  return [clamp(pointer.x, 130, W - 130), clamp(pointer.y, groundY + 12, H - 40)];
}

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  compact = W < 720;
  const box = copy.getBoundingClientRect();
  const top = compact ? Math.min(H * 0.3, box.bottom + 6) : 0;
  groundY = compact ? top + (H - top) * 0.78 : H * 0.8;
  rooScale = clamp(H * 0.00208, 0.42, 1.75) * (compact ? 0.8 : 1);
  skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#f8ecd6');
  skyGrad.addColorStop(1, '#f1d7a8');
  groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
  groundGrad.addColorStop(0, '#d3a271');
  groundGrad.addColorStop(1, '#c08c58');
  seed = SEED;
  speckles = [];
  const band = Math.max(10, H - groundY);
  for (let i = 0; i < 80; i++) speckles.push([rnd() * W, groundY + 8 + rnd() * (band - 16), 1 + rnd() * 2.2]);
  tufts = [];
  for (let i = 0; i < 7; i++) tufts.push([rnd() * W, groundY + 16 + rnd() * Math.max(8, band - 40)]);
  mesas = [];
  for (let i = 0; i < 3; i++) mesas.push([W * (0.05 + i * 0.32) + rnd() * 50, 150 + rnd() * 180, 51 + rnd() * 66]);
  if (!roo.placed) {
    roo.x = W * 0.28;
    roo.y = groundY + 16;
    roo.placed = true;
  }
  roo.x = clamp(roo.x, 130, W - 130);
  roo.y = clamp(roo.y, groundY + 8, H - 40);
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.lastMove = now;
  pointer.has = true;
});

function spawnDust(x, y, n, power) {
  for (let i = 0; i < n; i++) {
    const dir = rnd() < 0.5 ? -1 : 1;
    const s = 0.7 + 0.5 * power;
    dust.push({
      x: x + (rnd() - 0.5) * 34 * rooScale,
      y: y - rnd() * 8 * rooScale,
      vx: dir * (24 + rnd() * 90) * s * rooScale,
      vy: -(16 + rnd() * 80) * s * rooScale,
      r0: (4 + rnd() * 5) * rooScale,
      r1: (16 + rnd() * 17) * rooScale * s,
      t0: now,
      life: (DUST_LIFE + rnd() * 0.4) * s,
    });
  }
}

function update(dt) {
  if (dt > 0) {
    vx = (roo.x - prevX) / dt;
    vy = (roo.y - prevY) / dt;
  }
  prevX = roo.x;
  prevY = roo.y;
  const [gx, gy] = pointer.has ? goalPoint() : [roo.x, roo.y];
  const d = Math.hypot(gx - roo.x, gy - roo.y);
  if (pointer.has && !readyHopDone && roo.phase === 'idle') {
    readyHopDone = true;
    roo.phase = 'crouch';
    roo.t0 = now;
    roo.ready = true;
    roo.bounce = false;
  } else if (roo.phase === 'idle' && pointer.has && d <= TRIGGER && now - roo.landT > 1.1 && now - roo.lastBounce > BOUNCE_EVERY) {
    roo.phase = 'crouch';
    roo.t0 = now;
    roo.ready = false;
    roo.bounce = true;
    roo.lastBounce = now;
  } else if (roo.phase === 'idle' && pointer.has && d > TRIGGER && now - roo.landT > 0.05) {
    roo.phase = 'crouch';
    roo.t0 = now;
    roo.ready = false;
    roo.bounce = false;
  }
  if (roo.phase === 'crouch') {
    const wait = roo.ready ? READY_CROUCH : roo.bounce ? 0.08 : CROUCH;
    if (now - roo.t0 >= wait) {
      const headroom = Math.max(12, roo.y - 345 * rooScale - 8);
      roo.phase = 'flight';
      roo.t0 = now;
      roo.from = [roo.x, roo.y];
      if (roo.bounce) {
        roo.dur = BOUNCE_DUR;
        roo.arc = Math.min(BOUNCE_ARC, headroom);
        roo.goal = [roo.x, roo.y];
        roo.count = false;
      } else {
        let dur = Math.min(HOP_MAX, HOP_BASE + d * HOP_PER_PX);
        if (now - pointer.lastMove < MOVE_LINGER) dur = Math.min(dur, CHASE_CAP);
        roo.dur = dur;
        roo.arc = Math.max(14, Math.min(ARC_MIN + d * ARC_PER_PX, ARC_MAX, headroom));
        roo.goal = [gx, gy];
        roo.count = true;
      }
      spawnDust(roo.x, roo.y, 3, 0.5);
    }
  } else if (roo.phase === 'flight') {
    if (!roo.bounce && Math.hypot(gx - roo.goal[0], gy - roo.goal[1]) > 24) {
      // Retarget mid-air: resume as a short hop from here, so the roo swings
      // round to where the pointer went instead of snapping to it.
      const d2 = Math.hypot(gx - roo.x, gy - roo.y);
      const rest = clamp(roo.dur - (now - roo.t0), 0.16, 0.42);
      const room = Math.max(12, roo.y - 345 * rooScale - 8);
      roo.from = [roo.x, roo.y];
      roo.t0 = now;
      roo.dur = rest;
      roo.arc = Math.max(10, Math.min(ARC_MIN * 0.4 + d2 * ARC_PER_PX, 44, room));
      roo.goal = [gx, gy];
    }
    const p = Math.min(1, (now - roo.t0) / roo.dur);
    const [tx, ty] = roo.goal;
    roo.facing = tx >= roo.from[0] ? 1 : -1;
    roo.x = clamp(roo.from[0] + (tx - roo.from[0]) * p, 95, W - 95);
    roo.y = roo.from[1] + (ty - roo.from[1]) * p - Math.sin(p * Math.PI) * roo.arc;
    const lastP = trail[trail.length - 1];
    if (!roo.bounce && (!lastP || Math.hypot(roo.x - lastP.x, roo.y - lastP.y) > 18)) {
      trail.push({ x: roo.x, y: roo.y, t: now });
    }
    if (p >= 1) {
      roo.phase = 'idle';
      roo.landT = now;
      if (roo.count) {
        const hop = Math.round(Math.hypot(tx - roo.from[0], ty - roo.from[1]));
        hops++;
        hopsEl.textContent = String(hops);
        lastEl.textContent = String(hop);
      }
      spawnDust(roo.x, roo.y, roo.count ? 16 : 0, roo.count ? 1.2 : 0.7);
    }
  }
  trail = trail.filter((d) => now - d.t < TRAIL_LIFE);
  dust = dust.filter((d) => now - d.t0 < d.life);
  const vxF = vx * roo.facing;
  let tailTarget = clamp(-vxF * 0.0026, -0.9, 0.9) * 0.7 + 0.62;
  if (roo.phase === 'flight') {
    const p = clamp((now - roo.t0) / roo.dur, 0, 1);
    tailTarget -= Math.cos(p * Math.PI) * 0.3;
  } else {
    tailTarget += Math.sin(now * 1.6) * 0.08;
  }
  tailAng += (tailTarget - tailAng) * Math.min(1, dt / 0.09);
}

function squash() {
  let sy = 0.94 + Math.sin(now * 2.2) * 0.012;
  let sx = 1.05;
  let pitch = 0;
  let tuck = 0.1;
  if (roo.phase === 'crouch') {
    const wait = roo.ready ? READY_CROUCH : roo.bounce ? 0.08 : CROUCH;
    const p = clamp((now - roo.t0) / wait, 0, 1);
    sy = 1 - 0.3 * p;
    sx = 1 + 0.22 * p;
    tuck = 0;
  } else if (roo.phase === 'flight') {
    const p = clamp((now - roo.t0) / roo.dur, 0, 1);
    const vyn = Math.cos(p * Math.PI);
    sy = 1 + 0.15 * Math.abs(vyn);
    sx = 1 - 0.09 * Math.abs(vyn);
    pitch = -0.2 * vyn;
    tuck = Math.sin(clamp((p - 0.06) / 0.88, 0, 1) * Math.PI);
  }
  const sinceLand = now - roo.landT;
  const lq = 1 - clamp(sinceLand / LAND_RECOVER, 0, 1);
  if (lq > 0 && sinceLand < 1) {
    sy -= 0.3 * lq;
    sx += 0.24 * lq;
  }
  return { sy, sx, pitch, tuck };
}

function circle(x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
}

function cap(x1, y1, x2, y2, r, fill, stroke, lw) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.arc(x1, y1, r, a + Math.PI / 2, a - Math.PI / 2);
  ctx.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
}

function blob(x, y, rx, ry, fill, stroke, lw, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
}

function drawTail(a) {
  const lens = [46, 44, 36];
  const widths = [19, 13, 8];
  const bends = [0, 0.3, 0.42];
  for (let pass = 0; pass < 2; pass++) {
    let px = -30;
    let py = -112;
    let pa = Math.PI + a;
    for (let i = 0; i < 3; i++) {
      const nx = px + Math.cos(pa) * lens[i];
      const ny = py + Math.sin(pa) * lens[i];
      ctx.lineCap = 'round';
      ctx.strokeStyle = pass === 0 ? DARK : BODY;
      ctx.lineWidth = widths[i] + (pass === 0 ? 5 : 0);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      px = nx;
      py = ny;
      pa += bends[i];
    }
  }
}

function drawLeg(hipX, hipY, knee, foot, footAng, thick, tone) {
  cap(hipX, hipY, knee[0], knee[1], thick, tone, DARK, 2.5);
  cap(knee[0], knee[1], foot[0], foot[1], thick * 0.6, tone, DARK, 2.5);
  ctx.save();
  ctx.translate(foot[0], foot[1]);
  ctx.rotate(footAng);
  cap(-8, 0, 44, 0, 9, tone, DARK, 2.5);
  ctx.restore();
}

function drawRoo() {
  const { sy, sx, pitch, tuck } = squash();
  const lift = roo.phase === 'flight' ? Math.sin(clamp((now - roo.t0) / roo.dur, 0, 1) * Math.PI) * roo.arc : 0;
  const shrink = Math.max(0.35, 1 - lift / 260);
  const shadowY = (roo.phase === 'flight' && roo.goal ? roo.goal[1] : roo.y) + 7 * rooScale;
  ctx.fillStyle = `rgba(90,50,20,${0.2 * shrink})`;
  ctx.beginPath();
  ctx.ellipse(roo.x, shadowY, 64 * rooScale * shrink, 11 * rooScale * shrink, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(roo.x, roo.y);
  ctx.rotate(pitch);
  ctx.scale(roo.facing * sx * rooScale, sy * rooScale);

  drawTail(tailAng);
  const farKnee = [2 + 6 * tuck, -74 + -14 * tuck];
  const farFoot = [30 - 14 * tuck, -9 - 51 * tuck];
  const nearKnee = [18 + 12 * tuck, -78 + -14 * tuck];
  const nearFoot = [56 - 26 * tuck, -9 - 61 * tuck];
  drawLeg(-20, -118, farKnee, farFoot, -0.9 * tuck, 20, SHADE);
  cap(-22, -220, 8, -112, 38, BODY, DARK, 3);
  blob(4, -152, 24, 58, BELLY, null, 0, 0.18);
  drawLeg(-6, -124, nearKnee, nearFoot, -0.9 * tuck, 22, BODY);
  const pawX = 16 + 14 * tuck;
  const pawY = -198 + 12 * tuck;
  cap(16, -198, pawX + 14, pawY + 10, 8, BODY, DARK, 2.5);
  circle(pawX + 16, pawY + 12, 7, BODY, DARK, 2.5);
  cap(4, -244, 26, -212, 17, BODY, DARK, 3);
  blob(30, -296, 10, 24, BODY, DARK, 2.5, -0.3);
  blob(30, -296, 5, 15, INNER, null, 0, -0.3);
  blob(52, -292, 10, 24, BODY, DARK, 2.5, 0.18);
  blob(52, -292, 5, 15, INNER, null, 0, 0.18);
  circle(42, -266, 27, BODY, DARK, 3);
  cap(54, -256, 100, -248, 12.5, BODY, DARK, 3);
  circle(103, -248, 5, INK);
  circle(50, -268, 4.5, INK);
  circle(51.5, -269.5, 1.5, '#ffffff');
  ctx.restore();
}

function draw() {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, groundY);
  ctx.fillStyle = 'rgba(243,201,137,0.6)';
  ctx.beginPath();
  ctx.arc(W * 0.14, H * 0.15, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(223,178,135,0.85)';
  for (const m of mesas) {
    ctx.beginPath();
    ctx.moveTo(m[0], groundY);
    ctx.lineTo(m[0] + m[1] * 0.2, groundY - m[2]);
    ctx.lineTo(m[0] + m[1] * 0.8, groundY - m[2]);
    ctx.lineTo(m[0] + m[1], groundY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = '#b9854f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(W, groundY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(110,70,35,0.15)';
  for (const s of speckles) {
    ctx.beginPath();
    ctx.arc(s[0], s[1], s[2], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(122,84,40,0.7)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const t of tufts) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(t[0] + k * 4, t[1]);
      ctx.quadraticCurveTo(t[0] + k * 7, t[1] - 10, t[0] + k * 10, t[1] - 14 - (k === 0 ? 4 : 0));
      ctx.stroke();
    }
  }
  for (const d of trail) {
    const q = 1 - (now - d.t) / TRAIL_LIFE;
    if (q <= 0) continue;
    ctx.fillStyle = `rgba(122,74,40,${0.5 * q})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pointer.has) {
    const [gx, gy] = goalPoint();
    const r = 18 + Math.sin(now * 3.2) * 3;
    ctx.strokeStyle = 'rgba(122,74,40,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(122,74,40,0.85)';
    ctx.beginPath();
    ctx.arc(gx, gy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of dust) {
    const q = (now - d.t0) / d.life;
    if (q >= 1) continue;
    const tt = now - d.t0;
    const x = d.x + d.vx * tt;
    const y = d.y + d.vy * tt + 260 * rooScale * tt * tt;
    const r = d.r0 + (d.r1 - d.r0) * q;
    ctx.fillStyle = `rgba(236,211,168,${0.85 * (1 - q)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(150,100,55,${0.4 * (1 - q)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  drawRoo();
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  now += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
