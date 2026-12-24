const canvas = document.getElementById('scene');
const stage = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const hudHdg = document.getElementById('hud-hdg');
const hudLeads = document.getElementById('hud-leads');
const hudOpen = document.getElementById('hud-open');
const resetBtn = document.getElementById('reset-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable knobs
const maxSpeed = 285;
const turnRate = 2.6;
const leadReach = 320;

const W = 1280;
const H = 720;

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const cw = Math.max(1, window.innerWidth);
  const ch = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewScale = Math.max(cw / W, ch / H);
  offsetX = (cw - W * viewScale) * 0.5;
  offsetY = (ch - H * viewScale) * 0.5;
}

window.addEventListener('resize', resize);
resize();

// Deterministic PRNG for repeatable arctic pack ice
let seed = 7814;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Sutherland–Hodgman polygon clipper against half-plane (p - mid)·n <= 0
function clipPoly(poly, mx, my, nx, ny) {
  const out = [];
  const len = poly.length;
  if (!len) return out;
  for (let i = 0; i < len; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % len];
    const da = (a[0] - mx) * nx + (a[1] - my) * ny;
    const db = (b[0] - mx) * nx + (b[1] - my) * ny;
    const inA = da <= 0;
    const inB = db <= 0;
    if (inA && inB) {
      out.push(b);
    } else if (inA && !inB) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    } else if (!inA && inB) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      out.push(b);
    }
  }
  return out;
}

let floes = [];
let cracks = [];
let wakePath = [];
let brash = [];

function buildField() {
  seed = 7814;
  floes = [];
  cracks = [];
  wakePath = [];
  brash = [];

  const cols = 13;
  const rows = 8;
  const cellW = (W + 180) / cols;
  const cellH = (H + 160) / rows;
  const sites = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      sites.push({
        x: -90 + (c + 0.16 + rand() * 0.68) * cellW,
        y: -80 + (r + 0.16 + rand() * 0.68) * cellH,
      });
    }
  }

  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    let poly = [
      [-120, -110],
      [W + 120, -110],
      [W + 120, H + 110],
      [-120, H + 110],
    ];
    for (let j = 0; j < sites.length; j++) {
      if (i === j) continue;
      const o = sites[j];
      const dx = o.x - s.x;
      const dy = o.y - s.y;
      if (dx * dx + dy * dy > 290 * 290) continue;
      poly = clipPoly(poly, (s.x + o.x) * 0.5, (s.y + o.y) * 0.5, dx, dy);
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;

    // Centroid + local coordinates for crisp rotation
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < poly.length; k++) {
      cx += poly[k][0];
      cy += poly[k][1];
    }
    cx /= poly.length;
    cy /= poly.length;

    const local = [];
    let maxR = 0;
    for (let k = 0; k < poly.length; k++) {
      const lx = poly[k][0] - cx;
      const ly = poly[k][1] - cy;
      const d = Math.hypot(lx, ly);
      if (d > maxR) maxR = d;
      // Pull vertex inward by tiny hairline seam so intact field reads solid white
      const inset = d > 4 ? (d - 1.35) / d : 1;
      local.push([lx * inset, ly * inset]);
    }

    const tone = Math.floor(rand() * 3);
    const shadeVal = 224 + Math.floor(rand() * 20);
    floes.push({
      homeX: cx,
      homeY: cy,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      angle: 0,
      va: 0,
      local,
      radius: maxR,
      broken: false,
      cracked: 0,
      tone,
      fillTop: `rgb(${shadeVal - 8}, ${shadeVal + 1}, ${Math.min(255, shadeVal + 9)})`,
      fillEdge: tone === 0 ? '#789bb4' : tone === 1 ? '#6488a3' : '#85a6be',
      ridgeAngle: rand() * Math.PI,
      ridgeOffset: (rand() - 0.5) * 18,
    });
  }
}

const ship = {
  x: 1175,
  y: 505,
  angle: -2.85, // pointing WNW cleanly above lower-right HUD chip
  speed: 0,
  targetSpeed: 0,
  bowX: 1175,
  bowY: 505,
  moving: false,
};

const pointer = {
  active: false,
  x: 640,
  y: 360,
};

let time = 0;
let lastHudHdg = -1;
let lastHudLeads = -1;
let lastHudOpen = -1;
let leadCooldown = 0;

function resetField() {
  buildField();
  ship.x = 1175;
  ship.y = 505;
  ship.angle = -2.85;
  ship.speed = 0;
  ship.targetSpeed = 0;
  ship.moving = false;
  pointer.active = false;
  updateBowPos();
}

function updateBowPos() {
  ship.bowX = ship.x + Math.cos(ship.angle) * 78;
  ship.bowY = ship.y + Math.sin(ship.angle) * 78;
}

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetField();
});

function clientToWorld(cx, cy) {
  return {
    x: (cx - offsetX) / viewScale,
    y: (cy - offsetY) / viewScale,
  };
}

stage.addEventListener('pointerenter', (e) => {
  const p = clientToWorld(e.clientX, e.clientY);
  pointer.active = true;
  pointer.x = p.x;
  pointer.y = p.y;
  ship.moving = true;
  // Immediate fracture anticipation ahead of bow as ship engages
  spawnRadiatingLeads(ship.bowX, ship.bowY, ship.angle, 4);
});

stage.addEventListener('pointermove', (e) => {
  const p = clientToWorld(e.clientX, e.clientY);
  pointer.active = true;
  pointer.x = p.x;
  pointer.y = p.y;
  ship.moving = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function spawnRadiatingLeads(ox, oy, baseAngle, count) {
  // Keep only a crisp active fan of radiating leads ahead of the bow
  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) * 0.5) * 0.34 + (rand() - 0.5) * 0.14;
    let a = baseAngle + spread;
    let px = ox;
    let py = oy;
    const pts = [[px, py]];
    const segs = 6 + Math.floor(rand() * 3);
    const totalLen = leadReach * (0.58 + rand() * 0.54);
    const step = totalLen / segs;
    for (let s = 0; s < segs; s++) {
      // Angular crystalline fracture jitter rather than wiggly curves
      a += (rand() - 0.5) * 0.28;
      px += Math.cos(a) * step;
      py += Math.sin(a) * step;
      pts.push([px, py]);
    }
    cracks.push({
      pts,
      width: 2.8 + rand() * 1.4,
      progress: 0.22,
      alpha: 0.94,
      bornAt: time,
      branch: i % 2 === 0 && pts.length > 4 ? buildSubBranch(pts[2], a + (rand() > 0.5 ? 0.58 : -0.58), totalLen * 0.42) : null,
    });
  }
  while (cracks.length > 10) cracks.shift();
}

function buildSubBranch(start, angle, len) {
  const pts = [[start[0], start[1]]];
  let px = start[0];
  let py = start[1];
  let a = angle;
  const segs = 3;
  for (let s = 0; s < segs; s++) {
    a += (rand() - 0.5) * 0.25;
    px += Math.cos(a) * (len / segs);
    py += Math.sin(a) * (len / segs);
    pts.push([px, py]);
  }
  return pts;
}

function spawnBrashChunk(x, y, vx, vy) {
  if (brash.length > 90) brash.shift();
  const r = 3.2 + rand() * 6;
  const verts = [];
  const sides = 5 + Math.floor(rand() * 2);
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const rad = r * (0.65 + rand() * 0.45);
    verts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
  }
  brash.push({
    x,
    y,
    vx,
    vy,
    verts,
    rot: rand() * Math.PI * 2,
    vr: (rand() - 0.5) * 1.8,
    alpha: 0.86,
  });
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function update(dt) {
  time += dt;

  // Ship heavy-mass steering toward pointer
  if (pointer.active || ship.moving) {
    const dx = pointer.x - ship.x;
    const dy = pointer.y - ship.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 28) {
      const desired = Math.atan2(dy, dx);
      const diff = normalizeAngle(desired - ship.angle);
      const maxTurn = turnRate * dt;
      ship.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
      ship.targetSpeed = Math.min(maxSpeed, Math.max(120, dist * 1.18));
    } else {
      ship.targetSpeed = 0;
    }
  } else {
    ship.targetSpeed = 0;
  }

  // Heavy inertia acceleration / drag
  const accel = ship.targetSpeed > ship.speed ? 340 : 190;
  if (ship.speed < ship.targetSpeed) {
    ship.speed = Math.min(ship.targetSpeed, ship.speed + accel * dt);
  } else {
    ship.speed = Math.max(ship.targetSpeed, ship.speed - accel * dt);
  }

  ship.x += Math.cos(ship.angle) * ship.speed * dt;
  ship.y += Math.sin(ship.angle) * ship.speed * dt;
  updateBowPos();

  // Record wake path behind stern
  if (ship.speed > 18) {
    const sternX = ship.x - Math.cos(ship.angle) * 62;
    const sternY = ship.y - Math.sin(ship.angle) * 62;
    const last = wakePath[wakePath.length - 1];
    if (!last || Math.hypot(sternX - last.x, sternY - last.y) > 16) {
      wakePath.push({
        x: sternX,
        y: sternY,
        angle: ship.angle,
        width: 34,
        born: time,
      });
      if (wakePath.length > 68) wakePath.shift();
    }

    // Spawn small crushed brash-ice chunks off the shoulders
    if (rand() < 0.72) {
      const side = rand() > 0.5 ? 1 : -1;
      const nx = -Math.sin(ship.angle) * side;
      const ny = Math.cos(ship.angle) * side;
      spawnBrashChunk(
        ship.bowX - Math.cos(ship.angle) * 26 + nx * 24,
        ship.bowY - Math.sin(ship.angle) * 26 + ny * 24,
        nx * (28 + rand() * 44) - Math.cos(ship.angle) * 18,
        ny * (28 + rand() * 44) - Math.sin(ship.angle) * 18
      );
    }

    // Periodically refresh radiating fracture leads right ahead of the bow
    leadCooldown -= dt;
    if (leadCooldown <= 0) {
      spawnRadiatingLeads(ship.bowX, ship.bowY, ship.angle, 3);
      leadCooldown = 0.42;
    }
  }

  // Grow & retire fracture leads cleanly as the bow leaves them astern
  for (let i = cracks.length - 1; i >= 0; i--) {
    const c = cracks[i];
    c.progress = Math.min(1, c.progress + dt * 3.1);
    const ox = c.pts[0][0] - ship.bowX;
    const oy = c.pts[0][1] - ship.bowY;
    const behindBow = ox * Math.cos(ship.angle) + oy * Math.sin(ship.angle);
    if (behindBow < -14) {
      c.alpha -= dt * 2.8;
    } else if (time - c.bornAt > 1.6) {
      c.alpha -= dt * 0.85;
    }
    if (c.alpha <= 0.04) cracks.splice(i, 1);
  }

  // Floe wedge fracture & lateral fanning physics
  const fx = Math.cos(ship.angle);
  const fy = Math.sin(ship.angle);
  const nx = -fy;
  const ny = fx;

  let brokenCount = 0;
  for (let i = 0; i < floes.length; i++) {
    const f = floes[i];

    // Check distance to hull line segment (stern to slightly ahead of bow)
    const rx = f.x - ship.x;
    const ry = f.y - ship.y;
    const along = rx * fx + ry * fy;
    const across = rx * nx + ry * ny;

    // Pre-fracture glow / crack trigger ahead of bow
    if (along > 50 && along < 290 && Math.abs(across) < 165) {
      f.cracked = Math.min(1, f.cracked + dt * 3.0);
    }

    // Bow wedge collision pushes floes cleanly sideways so a wide black channel opens!
    const hullHalfLen = 108;
    const hullHalfWid = along > 20 ? Math.max(22, 74 - (along - 20) * 0.48) : 76;

    if (Math.abs(along) < hullHalfLen + f.radius * 0.56 && Math.abs(across) < hullHalfWid + f.radius * 0.52) {
      const sign = across >= 0 ? 1 : -1;
      const pen = (hullHalfWid + f.radius * 0.52) - Math.abs(across);
      const push = (145 + pen * 5.8 + ship.speed * 0.65) * dt;
      f.vx += nx * sign * push;
      f.vy += ny * sign * push;
      // Slight aft drag & dramatic rotation as slabs tilt along the channel bank
      f.vx -= fx * 22 * dt;
      f.vy -= fy * 22 * dt;
      f.va += sign * (0.48 + (f.tone - 1) * 0.16) * dt * (1 + pen * 0.04);
      f.broken = true;
    }

    // Gentle floe-to-floe widening pressure near broken bank
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.angle += f.va * dt;

    // Heavy viscous polar water damping
    const damp = Math.exp(-dt * 2.15);
    f.vx *= damp;
    f.vy *= damp;
    f.va *= Math.exp(-dt * 2.4);

    if (f.broken || Math.hypot(f.x - f.homeX, f.y - f.homeY) > 6) {
      brokenCount++;
    }
  }

  // Update brash ice debris floating in the black channel
  for (let i = 0; i < brash.length; i++) {
    const b = brash[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += b.vr * dt;
    b.vx *= Math.exp(-dt * 2.4);
    b.vy *= Math.exp(-dt * 2.4);
  }

  // Keep HUD updated only when integers change
  const hdg = Math.round(((ship.angle * 180) / Math.PI + 450) % 360);
  if (hdg !== lastHudHdg) {
    hudHdg.textContent = `${String(hdg).padStart(3, '0')}°`;
    lastHudHdg = hdg;
  }
  const activeLeads = cracks.length;
  if (activeLeads !== lastHudLeads) {
    hudLeads.textContent = String(activeLeads);
    lastHudLeads = activeLeads;
  }
  const openPct = Math.min(48, Math.round((brokenCount / Math.max(1, floes.length)) * 115));
  if (openPct !== lastHudOpen) {
    hudOpen.textContent = `${openPct}%`;
    lastHudOpen = openPct;
  }
}

function drawOcean() {
  const sea = ctx.createRadialGradient(ship.x, ship.y, 40, W * 0.5, H * 0.5, 920);
  sea.addColorStop(0, '#0c2235');
  sea.addColorStop(0.5, '#071624');
  sea.addColorStop(1, '#030b14');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, W, H);

  // Subtle deep-water current striations visible inside the open channel
  ctx.strokeStyle = 'rgba(72, 128, 162, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < wakePath.length; i++) {
    const p = wakePath[i];
    const age = i / Math.max(1, wakePath.length);
    const span = 22 + (1 - age) * 32;
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const ripple = Math.sin(time * 2.5 - i * 0.5) * 4;
    ctx.globalAlpha = 0.08 + age * 0.34;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * (span + ripple), p.y + ny * (span + ripple));
    ctx.lineTo(p.x - nx * (span - ripple), p.y - ny * (span - ripple));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Twin curling propeller-wash foam ribbons astern
  if (wakePath.length > 2) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i < wakePath.length; i++) {
        const p = wakePath[i];
        const age = i / (wakePath.length - 1);
        const spread = 12 + (1 - age) * 28;
        const nx = -Math.sin(p.angle) * side;
        const ny = Math.cos(p.angle) * side;
        const wx = p.x + nx * spread;
        const wy = p.y + ny * spread;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.strokeStyle = 'rgba(182, 218, 238, 0.36)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Center turbulent stern foam ribbon
    ctx.beginPath();
    for (let i = 0; i < wakePath.length; i++) {
      const p = wakePath[i];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = 'rgba(218, 238, 248, 0.24)';
    ctx.lineWidth = 10;
    ctx.stroke();
  }
}

function tracePoly(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawFloes() {
  // Pass 1: submerged turquoise ice-shelf thickness bevel beneath every slab
  for (let i = 0; i < floes.length; i++) {
    const f = floes[i];
    ctx.save();
    ctx.translate(f.x + 3.5, f.y + 5);
    ctx.rotate(f.angle);
    tracePoly(f.local);
    ctx.fillStyle = f.broken ? '#38627d' : '#8aa8be';
    ctx.fill();
    ctx.restore();
  }

  // Pass 2: crisp snow-topped pack ice slabs
  for (let i = 0; i < floes.length; i++) {
    const f = floes[i];
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    tracePoly(f.local);
    ctx.fillStyle = f.fillTop;
    ctx.fill();

    // Subtle hairline pressure ridge border separating floes cleanly
    ctx.strokeStyle = f.broken ? 'rgba(42, 74, 98, 0.85)' : 'rgba(130, 162, 186, 0.72)';
    ctx.lineWidth = f.broken ? 1.8 : 1.15;
    ctx.stroke();

    // Subtle wind-swept snow drift highlight inside each floe
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const rc = Math.cos(f.ridgeAngle) * f.radius * 0.36;
    const rs = Math.sin(f.ridgeAngle) * f.radius * 0.36;
    ctx.moveTo(-rc, -rs + f.ridgeOffset * 0.35);
    ctx.lineTo(rc, rs + f.ridgeOffset * 0.35);
    ctx.stroke();

    // Extra crisp dark fracture seam on stressed floes ahead of bow
    if (f.cracked > 0.15 && !f.broken) {
      ctx.strokeStyle = `rgba(12, 34, 54, ${0.42 * f.cracked})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rc * 1.15, -rs * 1.15);
      ctx.lineTo(0, f.ridgeOffset * 0.2);
      ctx.lineTo(rc * 1.15, rs * 1.15);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawBrash() {
  for (let i = 0; i < brash.length; i++) {
    const b = brash[i];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    tracePoly(b.verts);
    ctx.fillStyle = `rgba(218, 234, 244, ${b.alpha})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(116, 152, 178, ${b.alpha * 0.6})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
}

function drawCracks() {
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  for (let i = 0; i < cracks.length; i++) {
    const c = cracks[i];
    const pts = c.pts;
    const maxSeg = Math.max(1, Math.floor((pts.length - 1) * c.progress));

    // Taper segment-by-segment from thick dark lead at bow to razor hairline tip
    for (let s = 0; s < maxSeg; s++) {
      const t = s / Math.max(1, pts.length - 1);
      const segW = Math.max(0.65, c.width * (1 - t * 0.82));
      const p0 = pts[s];
      const p1 = pts[s + 1];

      ctx.strokeStyle = `rgba(98, 146, 178, ${0.42 * c.alpha * (1 - t * 0.5)})`;
      ctx.lineWidth = segW + 2.2;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();

      ctx.strokeStyle = `rgba(6, 20, 34, ${0.95 * c.alpha})`;
      ctx.lineWidth = segW;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }

    if (c.branch && c.progress > 0.4) {
      const bp = c.branch;
      for (let s = 0; s < bp.length - 1; s++) {
        const bt = s / (bp.length - 1);
        ctx.strokeStyle = `rgba(8, 24, 40, ${0.82 * c.alpha})`;
        ctx.lineWidth = Math.max(0.55, c.width * 0.55 * (1 - bt * 0.72));
        ctx.beginPath();
        ctx.moveTo(bp[s][0], bp[s][1]);
        ctx.lineTo(bp[s + 1][0], bp[s + 1][1]);
        ctx.stroke();
      }
    }
  }
}

function drawIcebreaker() {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Subtle heavy-hull cast shadow on water/ice
  ctx.fillStyle = 'rgba(2, 10, 18, 0.52)';
  ctx.beginPath();
  ctx.moveTo(82, 5);
  ctx.quadraticCurveTo(38, 34, -74, 30);
  ctx.lineTo(-82, 22);
  ctx.lineTo(-82, -16);
  ctx.lineTo(-74, -24);
  ctx.quadraticCurveTo(38, -28, 82, 5);
  ctx.closePath();
  ctx.fill();

  // Crushed white bow foam chevrons when moving
  if (ship.speed > 25) {
    const fAlpha = Math.min(0.82, ship.speed / 240);
    ctx.strokeStyle = `rgba(232, 246, 255, ${fAlpha})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(82, 0);
    ctx.quadraticCurveTo(44, -28, 12, -38);
    ctx.moveTo(82, 0);
    ctx.quadraticCurveTo(44, 28, 12, 38);
    ctx.stroke();
  }

  // Main oxblood-red polar hull
  const hullGrad = ctx.createLinearGradient(0, -28, 0, 28);
  hullGrad.addColorStop(0, '#c2392d');
  hullGrad.addColorStop(0.45, '#9d2820');
  hullGrad.addColorStop(1, '#5d1713');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(80, 0); // heavy ice ram prow
  ctx.quadraticCurveTo(34, -28, -72, -26);
  ctx.lineTo(-80, -18);
  ctx.lineTo(-80, 18);
  ctx.lineTo(-72, 26);
  ctx.quadraticCurveTo(34, 28, 80, 0);
  ctx.closePath();
  ctx.fill();

  // Steel gunwale rim
  ctx.strokeStyle = '#1b2630';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Reinforced black iron bow ice-belt plating
  ctx.fillStyle = '#202b36';
  ctx.beginPath();
  ctx.moveTo(80, 0);
  ctx.quadraticCurveTo(58, -14, 42, -16);
  ctx.lineTo(42, 16);
  ctx.quadraticCurveTo(58, 14, 80, 0);
  ctx.closePath();
  ctx.fill();

  // Foredeck hatch & yellow anchor markings
  ctx.fillStyle = '#73211b';
  ctx.fillRect(18, -13, 20, 26);
  ctx.strokeStyle = '#e8c458';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(20, -11, 16, 22);

  // Stern helicopter landing pad
  ctx.fillStyle = '#2c3d4b';
  ctx.fillRect(-74, -18, 32, 36);
  ctx.strokeStyle = '#e8eef2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-58, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  // H mark
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-62, -6);
  ctx.lineTo(-62, 6);
  ctx.moveTo(-54, -6);
  ctx.lineTo(-54, 6);
  ctx.moveTo(-62, 0);
  ctx.lineTo(-54, 0);
  ctx.stroke();

  // White tiered superstructure deckhouse
  ctx.fillStyle = '#dfe8ef';
  ctx.fillRect(-38, -18, 52, 36);
  ctx.fillStyle = '#f5f9fc';
  ctx.fillRect(-26, -15, 36, 30);

  // Wide polar bridge wings + slate windows
  ctx.fillStyle = '#eef5f9';
  ctx.fillRect(-4, -24, 16, 48);
  ctx.fillStyle = '#152534';
  ctx.fillRect(6, -21, 4, 42);

  // Orange lifeboats on upper flanks
  ctx.fillStyle = '#e26a2c';
  ctx.fillRect(-28, -21, 14, 5);
  ctx.fillRect(-28, 16, 14, 5);

  // Twin red/black funnel & radar mast
  ctx.fillStyle = '#1b2630';
  ctx.fillRect(-24, -7, 14, 14);
  ctx.fillStyle = '#c4372a';
  ctx.fillRect(-21, -5, 8, 10);
  ctx.strokeStyle = '#f4f8fb';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-1, -10);
  ctx.lineTo(-1, 10);
  ctx.stroke();

  ctx.restore();
}

function render() {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  ctx.clearRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawOcean();
  drawBrash();
  drawFloes();
  drawCracks();
  drawIcebreaker();

  ctx.restore();
}

buildField();
updateBowPos();

if (reducedMotion) {
  // Static hero state showing carved channel, fanned floes, and radiating leads
  ship.x = 640;
  ship.y = 385;
  ship.angle = -2.6;
  ship.speed = 180;
  updateBowPos();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const wx = 1040 + (ship.x - 1040) * t;
    const wy = 590 + (ship.y - 590) * t;
    wakePath.push({ x: wx, y: wy, angle: ship.angle, width: 34, born: 0 });
  }
  for (let i = 0; i < floes.length; i++) {
    const f = floes[i];
    const rx = f.x - ship.x;
    const ry = f.y - ship.y;
    const fx = Math.cos(ship.angle);
    const fy = Math.sin(ship.angle);
    const along = rx * fx + ry * fy;
    const across = rx * -fy + ry * fx;
    if (along < 40 && along > -460 && Math.abs(across) < 110) {
      const s = across >= 0 ? 1 : -1;
      f.x += -fy * s * 64;
      f.y += fx * s * 64;
      f.angle = s * 0.24;
      f.broken = true;
    }
  }
  spawnRadiatingLeads(ship.bowX, ship.bowY, ship.angle, 5);
  cracks.forEach((c) => {
    c.progress = 1;
  });
  hudLeads.textContent = String(cracks.length);
  hudOpen.textContent = '19%';
  render();
  window.addEventListener('resize', render);
} else {
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
}
