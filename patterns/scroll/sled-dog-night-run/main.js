/**
 * Night sled run scrubbed by scroll.
 *
 * The team holds its screen position while the world slides past it: open moor, then a birch
 * corridor with snow falling through the headlamp cone, then the checkpoint's lantern glow
 * with steam rising off the dogs. The route is a pure function of scroll progress; the run
 * cycle, breath puffs and falling snow are driven by the clock, so the team is always moving.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 640; // scroll track height, in viewports
const TRAVEL = 2700; // world px the camera covers over the full scroll
const CORRIDOR_START = 1750; // world x where the birch corridor begins
const CORRIDOR_END = 2310; // world x where the birch corridor ends
const LANTERN_X = 3690; // world x of the checkpoint lantern pole
const CABIN_X = 3760; // world x of the checkpoint cabin (left edge)
const FLAKES = 150; // near-layer snow flakes
const FAR_FLAKES = 60; // far-layer snow flakes
const RUN_SPEED = 8.5; // rad/s of the gallop cycle
const DOG_X = [705, 830, 955, 1080]; // gang order, lead dog last
const SLED_X = 470; // sled bed left edge
const GROUND_Y = 558; // where the team's feet run
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kmOut = document.querySelector('[data-km]');
const stageOut = document.querySelector('[data-stage]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- World data (built once, deterministic) ---------------------------------------------------
const rng = mulberry32(20261214);

const stars = [];
for (let i = 0; i < 90; i++) {
  stars.push({ x: rng() * 1280, y: rng() * 360, r: 0.6 + rng() * 1.2, tw: rng() * 6.28, warm: rng() < 0.14 });
}

const farTrunks = [];
for (let wx = 1350; wx < 3050; wx += 120 + rng() * 170) {
  farTrunks.push({ wx, w: 9 + rng() * 9, top: 255 + rng() * 90, base: 498 + rng() * 42, lean: (rng() - 0.5) * 0.06 });
}
const nearTrunks = [];
for (let wx = CORRIDOR_START; wx < CORRIDOR_END; wx += 88 + rng() * 62) {
  nearTrunks.push({ wx, w: 24 + rng() * 18, top: 252 + rng() * 48, base: 536 + rng() * 22, lean: (rng() - 0.5) * 0.05 });
}

const bushes = [];
for (let wx = 40; wx < 1260; wx += 110 + rng() * 130) {
  bushes.push({ wx, w: 46 + rng() * 60, h: 12 + rng() * 16 });
}
const poles = [260, 780, 1240];

const flakes = [];
for (let i = 0; i < FLAKES; i++) {
  flakes.push({ sx: rng(), y0: rng() * 780, r: 1.4 + rng() * 2.2, sp: 26 + rng() * 46, dr: rng() * 2 - 1 });
}
const farFlakes = [];
for (let i = 0; i < FAR_FLAKES; i++) {
  farFlakes.push({ sx: rng(), y0: rng() * 700, r: 0.8 + rng() * 1.2, sp: 14 + rng() * 22, dr: rng() * 2 - 1 });
}

const CONE = [
  [544, 442],
  [700, 562],
  [1160, 562],
];
function inCone(x, y) {
  const [a, b, c] = CONE;
  const s1 = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const s2 = (c[0] - b[0]) * (y - b[1]) - (c[1] - b[1]) * (x - b[0]);
  const s3 = (a[0] - c[0]) * (y - c[1]) - (a[1] - c[1]) * (x - c[0]);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
}

function line(x1, y1, x2, y2, w, color) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// --- Scene parts ------------------------------------------------------------------------------

function drawTrunk(sx, trunk, fill, shade) {
  const wHalf = trunk.w / 2;
  const top = Math.min(trunk.top, H - 40);
  ctx.save();
  ctx.translate(sx, trunk.base);
  ctx.rotate(trunk.lean);
  ctx.beginPath();
  ctx.moveTo(-wHalf * 1.4, 6);
  ctx.lineTo(-wHalf, top - trunk.base);
  ctx.lineTo(wHalf, top - trunk.base);
  ctx.lineTo(wHalf * 1.4, 6);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (shade) {
    ctx.fillStyle = shade;
    ctx.fillRect(-wHalf, top - trunk.base, wHalf * 0.7, trunk.base - top);
  }
  ctx.restore();
  // birch lenticel dashes
  if (trunk.w > 16) {
    ctx.fillStyle = 'rgba(32, 44, 62, 0.8)';
    for (let k = 0; k < 4; k++) {
      const y = trunk.top + 30 + ((k * 53 + trunk.wx) % Math.max(30, trunk.base - trunk.top - 50));
      ctx.fillRect(sx - wHalf * 0.5 + ((k * 17) % 8), y, trunk.w * 0.4, 3);
    }
  }
}

function leg(hx, hy, ph) {
  const s = Math.sin(ph);
  const lift = Math.max(0, Math.sin(ph + 0.6));
  const kx = hx + s * 14;
  const ky = hy + 16;
  const fx = kx + s * 12;
  const fy = -3 - lift * 13;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.lineTo(fx, fy);
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawDog(x, gy, phase, amberRim) {
  ctx.save();
  ctx.translate(x, gy);
  ctx.rotate(-0.09);
  const body = '#182234';

  // tail
  ctx.beginPath();
  ctx.moveTo(-44, -52);
  ctx.quadraticCurveTo(-66, -66, -58, -88);
  ctx.quadraticCurveTo(-50, -72, -38, -56);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();

  // body
  ctx.beginPath();
  ctx.moveTo(-46, -52);
  ctx.bezierCurveTo(-48, -66, -28, -68, -8, -64);
  ctx.bezierCurveTo(14, -60, 26, -62, 40, -58);
  ctx.bezierCurveTo(50, -50, 46, -34, 38, -28);
  ctx.bezierCurveTo(16, -22, -20, -24, -38, -30);
  ctx.bezierCurveTo(-48, -34, -48, -44, -46, -52);
  ctx.closePath();
  ctx.fill();

  // neck and head
  ctx.beginPath();
  ctx.moveTo(26, -58);
  ctx.bezierCurveTo(36, -72, 46, -80, 58, -80);
  ctx.lineTo(78, -72);
  ctx.quadraticCurveTo(82, -68, 76, -64);
  ctx.lineTo(56, -62);
  ctx.bezierCurveTo(44, -60, 36, -54, 32, -46);
  ctx.closePath();
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(46, -76);
  ctx.lineTo(43, -92);
  ctx.lineTo(55, -79);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(58, -78);
  ctx.lineTo(58, -92);
  ctx.lineTo(67, -78);
  ctx.closePath();
  ctx.fill();

  // moonlit rim along the back
  ctx.beginPath();
  ctx.moveTo(-40, -58);
  ctx.bezierCurveTo(-10, -66, 20, -62, 32, -58);
  ctx.strokeStyle = 'rgba(215, 232, 255, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // legs, galloping
  ctx.strokeStyle = body;
  leg(30, -50, phase);
  leg(20, -50, phase + 2.6);
  leg(-26, -46, phase + 1.2);
  leg(-36, -46, phase + 3.8);

  // harness band over the shoulders
  ctx.beginPath();
  ctx.arc(28, -50, 15, -Math.PI * 0.95, -Math.PI * 0.1);
  ctx.strokeStyle = '#b98748';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // lantern light rims the chest on the approach
  if (amberRim > 0.02) {
    ctx.beginPath();
    ctx.moveTo(40, -56);
    ctx.quadraticCurveTo(48, -44, 38, -28);
    ctx.strokeStyle = `rgba(255, 185, 105, ${0.7 * amberRim})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSled(t) {
  const x = SLED_X;
  const gy = GROUND_Y;
  // runner track left behind
  ctx.save();
  ctx.setLineDash([16, 20]);
  line(x - 420, gy - 2, x - 8, gy - 2, 3, 'rgba(140, 162, 192, 0.35)');
  ctx.restore();
  // runner with upturned tip
  ctx.beginPath();
  ctx.moveTo(x - 4, gy - 3);
  ctx.lineTo(x + 128, gy - 3);
  ctx.quadraticCurveTo(x + 142, gy - 4, x + 148, gy - 18);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1c1610';
  ctx.stroke();
  // deck slats
  line(x + 16, gy - 3, x + 16, gy - 46, 4, '#241a10');
  line(x + 86, gy - 3, x + 86, gy - 42, 4, '#241a10');
  // cargo bag
  ctx.beginPath();
  ctx.roundRect(x + 12, gy - 92, 64, 46, 8);
  ctx.fillStyle = '#342718';
  ctx.fill();
  ctx.strokeStyle = '#1c1410';
  ctx.lineWidth = 2;
  ctx.stroke();
  line(x + 30, gy - 92, x + 26, gy - 46, 2.5, '#1c1410');
  // brush bow and handlebow
  ctx.beginPath();
  ctx.moveTo(x + 96, gy - 44);
  ctx.quadraticCurveTo(x + 124, gy - 62, x + 130, gy - 90);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#4a3018';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 2, gy - 52);
  ctx.quadraticCurveTo(x - 14, gy - 66, x - 18, gy - 84);
  ctx.stroke();
}

function drawMusher(t) {
  const mx = SLED_X + 38;
  const gy = GROUND_Y;
  const bob = Math.sin(t * 2.1) * 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#131d2b';
  // torso
  line(mx, gy - 60 + bob, mx + 20, gy - 102 + bob, 11, '#131d2b');
  // legs braced on the runners
  line(mx + 2, gy - 58 + bob, mx + 12, gy - 28, 6, '#131d2b');
  line(mx + 12, gy - 28, mx + 2, gy - 2, 6, '#131d2b');
  line(mx + 6, gy - 58 + bob, mx + 18, gy - 26, 6, '#131d2b');
  line(mx + 18, gy - 26, mx + 34, gy - 2, 6, '#131d2b');
  // arm back to the handlebow
  line(mx + 18, gy - 98 + bob, mx - 8, gy - 82 + bob, 5.5, '#131d2b');
  line(mx - 8, gy - 82 + bob, mx - 22, gy - 82, 5.5, '#131d2b');
  // hooded head
  ctx.beginPath();
  ctx.arc(mx + 27, gy - 112 + bob, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#131d2b';
  ctx.fill();
  // headlamp
  const lx = mx + 34;
  const ly = gy - 116 + bob;
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 18);
  glow.addColorStop(0, 'rgba(255, 244, 205, 0.9)');
  glow.addColorStop(1, 'rgba(255, 244, 205, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 18, ly - 18, 36, 36);
  ctx.beginPath();
  ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6d8';
  ctx.fill();
}

function drawCheckpoint(p, t) {
  const lx = LANTERN_X - p * TRAVEL;
  const bx = CABIN_X - p * TRAVEL;
  const glowAmt = 0.06 + 0.3 * smooth(p, 0.62, 1);
  if (lx > -460) {
    // warm halo the lantern throws on the night
    const halo = ctx.createRadialGradient(lx, 470, 20, lx, 470, 400);
    halo.addColorStop(0, `rgba(255, 165, 60, ${glowAmt * 2.2})`);
    halo.addColorStop(1, 'rgba(255, 165, 60, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 420, 60, 840, 660);
  }
  if (bx > -260 && bx < W + 20) {
    // cabin
    ctx.fillStyle = '#101826';
    ctx.fillRect(bx, 400, 190, 160);
    ctx.beginPath();
    ctx.moveTo(bx - 14, 402);
    ctx.lineTo(bx + 95, 330);
    ctx.lineTo(bx + 204, 402);
    ctx.closePath();
    ctx.fill();
    // chimney and a thread of smoke
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(bx + 140, 344, 16, 40);
    for (let k = 0; k < 3; k++) {
      const s = (t * 0.24 + k * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(bx + 148 + Math.sin(t + k * 2) * 6, 336 - s * 70, 4 + s * 8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(150, 168, 190, ${0.22 * (1 - s)})`;
      ctx.fill();
    }
    // lit window
    ctx.fillStyle = '#ffb85e';
    ctx.fillRect(bx + 46, 440, 36, 28);
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 46, 440, 36, 28);
    line(bx + 64, 440, bx + 64, 468, 2, '#0b1220');
    // door
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(bx + 118, 480, 30, 80);
  }
  if (lx > -60 && lx < W + 20) {
    // lantern pole with a bright box lantern and a pennant
    line(lx, 320, lx, 562, 5, '#141c28');
    ctx.fillStyle = '#1a2432';
    ctx.fillRect(lx - 13, 328, 26, 34);
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath();
    ctx.arc(lx, 345, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(lx, 318);
    ctx.lineTo(lx - 34, 324);
    ctx.lineTo(lx, 332);
    ctx.closePath();
    ctx.fillStyle = '#ff9d3c';
    ctx.fill();
  }
  // lantern pool of light on the snow
  if (lx > -400) {
    const pool = ctx.createRadialGradient(lx, 572, 10, lx, 572, 300);
    pool.addColorStop(0, `rgba(255, 170, 70, ${glowAmt * 1.6})`);
    pool.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.save();
    ctx.translate(lx, 572);
    ctx.scale(1, 0.12);
    ctx.translate(-lx, -572);
    ctx.fillStyle = pool;
    ctx.fillRect(lx - 320, -1900, 640, 3800);
    ctx.restore();
  }
}

// --- Frame ------------------------------------------------------------------------------------

function draw(p, t) {
  const camX = p * TRAVEL;

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#0a1422');
  sky.addColorStop(1, '#1b2c44');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 400);
  for (const s of stars) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = s.warm ? `rgba(255, 214, 160, ${0.5 + 0.4 * Math.sin(t * 2 + s.tw)})` : `rgba(214, 228, 248, ${0.4 + 0.4 * Math.sin(t * 1.6 + s.tw)})`;
    ctx.fill();
  }
  // moon
  const mx = 1140;
  const my = 118;
  const mhalo = ctx.createRadialGradient(mx, my, 6, mx, my, 74);
  mhalo.addColorStop(0, 'rgba(226, 236, 250, 0.5)');
  mhalo.addColorStop(1, 'rgba(226, 236, 250, 0)');
  ctx.fillStyle = mhalo;
  ctx.fillRect(mx - 80, my - 80, 160, 160);
  ctx.beginPath();
  ctx.arc(mx, my, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#e6edf8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx - 8, my - 6, 5, 0, Math.PI * 2);
  ctx.arc(mx + 7, my + 8, 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(180, 196, 218, 0.6)';
  ctx.fill();

  // far ridges
  for (const [pf, base, amp1, amp2, col] of [
    [0.12, 382, 26, 12, '#101a2c'],
    [0.22, 392, 16, 9, '#16233a'],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-60, 420);
    for (let x = -60; x <= W + 64; x += 64) {
      const wx = x + camX * pf;
      ctx.lineTo(x, base - (amp1 * Math.sin(wx * 0.004) + amp2 * Math.sin(wx * 0.0093 + 2) + amp1 * 0.4));
    }
    ctx.lineTo(W + 64, 420);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }

  // far birches (thin, tops kept below the copy)
  for (const tr of farTrunks) {
    const sx = tr.wx - camX * 0.5;
    if (sx > -40 && sx < W + 40) drawTrunk(sx, tr, '#8fa0b8', null);
  }

  // checkpoint, behind the ground so its glow lands on the snow
  drawCheckpoint(p, t);

  // snow ground
  const ground = ctx.createLinearGradient(0, 400, 0, H);
  ground.addColorStop(0, '#3a4a66');
  ground.addColorStop(0.45, '#8fa2bd');
  ground.addColorStop(1, '#e4edf9');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 400, W, H - 400);
  // the packed trail
  ctx.save();
  ctx.setLineDash([26, 34]);
  line(0, 566, W, 566, 2.5, 'rgba(120, 140, 170, 0.4)');
  line(0, 586, W, 586, 2, 'rgba(120, 140, 170, 0.28)');
  ctx.restore();

  // moor scrub and reflective trail markers
  for (const b of bushes) {
    const sx = b.wx - camX;
    if (sx > -90 && sx < W + 90) {
      ctx.beginPath();
      ctx.ellipse(sx, 562, b.w / 2, b.h, 0, Math.PI, 0);
      ctx.fillStyle = '#0e1727';
      ctx.fill();
    }
  }
  for (const wx of poles) {
    const sx = wx - camX;
    if (sx > -20 && sx < W + 20) {
      line(sx, 560, sx, 505, 3, '#1a2434');
      ctx.beginPath();
      ctx.arc(sx, 512, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb45e';
      ctx.fill();
      const g = ctx.createRadialGradient(sx, 512, 0, sx, 512, 12);
      g.addColorStop(0, 'rgba(255, 180, 94, 0.55)');
      g.addColorStop(1, 'rgba(255, 180, 94, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 12, 500, 24, 24);
    }
  }

  // headlamp pool of light on the trail
  const cp = ctx.createRadialGradient(930, 566, 10, 930, 566, 260);
  cp.addColorStop(0, 'rgba(255, 228, 170, 0.22)');
  cp.addColorStop(1, 'rgba(255, 228, 170, 0)');
  ctx.save();
  ctx.translate(930, 566);
  ctx.scale(1, 0.1);
  ctx.translate(-930, -566);
  ctx.fillStyle = cp;
  ctx.fillRect(650, -1900, 560, 3800);
  ctx.restore();

  // corridor birches, behind the team
  for (const tr of nearTrunks) {
    const sx = tr.wx - camX * 0.9;
    if (sx > -50 && sx < W + 50) drawTrunk(sx, tr, '#dde6ee', 'rgba(150, 168, 190, 0.7)');
  }

  // the headlamp cone
  ctx.beginPath();
  ctx.moveTo(CONE[0][0], CONE[0][1]);
  ctx.lineTo(CONE[1][0], CONE[1][1]);
  ctx.lineTo(CONE[2][0], CONE[2][1]);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 238, 196, 0.15)';
  ctx.fill();
  line(CONE[0][0], CONE[0][1], CONE[2][0], CONE[2][1], 1.5, 'rgba(255, 226, 170, 0.22)');

  // team
  drawSled(t);
  drawMusher(t);
  const corridorAmt = smooth(p, 0.2, 0.42);
  const steamAmt = smooth(p, 0.76, 0.95);
  // gang line, taut through every harness
  ctx.beginPath();
  ctx.moveTo(SLED_X + 130, GROUND_Y - 90);
  DOG_X.forEach((dx, i) => {
    const cy2 = GROUND_Y - 54 + Math.sin(t * RUN_SPEED + i) * 2;
    ctx.lineTo(dx + 30, cy2);
  });
  ctx.strokeStyle = '#caa268';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  DOG_X.forEach((dx, i) => {
    const phase = t * RUN_SPEED + i * 0.9;
    const bob = Math.sin(phase * 0.5) * 3;
    drawDog(dx, GROUND_Y + bob, phase, steamAmt);

    // breath, with a held core
    const mux = dx + 76;
    const muy = GROUND_Y - 68 + bob;
    for (let k = 0; k < 3; k++) {
      const s = (t * 0.7 + i * 0.31 + k * 0.22) % 1;
      const px = mux - s * 26 + Math.sin(s * 5 + i) * 4;
      const py = muy - s * 18;
      ctx.beginPath();
      ctx.arc(px, py, 4 + s * 8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 242, 252, ${0.2 * (1 - s)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, 2 + s * 3.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(244, 249, 255, ${0.7 * (1 - s)})`;
      ctx.fill();
    }
    // steam off the back on the approach
    if (steamAmt > 0.02) {
      for (let k = 0; k < 3; k++) {
        const s = (t * 0.42 + i * 0.27 + k * 0.3) % 1;
        const px = dx - 10 + Math.sin(s * 6 + i * 2) * 7;
        const py = GROUND_Y - 66 - s * 88;
        ctx.beginPath();
        ctx.arc(px, py, 6 + s * 11, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(234, 242, 252, ${steamAmt * 0.5 * (1 - s)})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + s * 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(246, 250, 255, ${steamAmt * 0.55 * (1 - s)})`;
        ctx.fill();
      }
    }
  });

  // falling snow; flakes inside the beam burn brighter
  const boost = 0.5 + 0.35 * corridorAmt;
  for (const f of farFlakes) {
    const x = (((f.sx * 1500 - camX * 0.5 + t * f.dr * 14) % 1700) + 1700) % 1700 - 210;
    const y = ((f.y0 + t * f.sp) % 760) - 20;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(206, 220, 238, ${0.3 * boost})`;
    ctx.fill();
  }
  for (const f of flakes) {
    const x = (((f.sx * 1600 - camX * 1.15 + t * f.dr * 22) % 1700) + 1700) % 1700 - 210;
    const y = ((f.y0 + t * f.sp) % 780) - 30;
    const lit = inCone(x, y);
    ctx.beginPath();
    ctx.arc(x, y, f.r * (lit ? 1.3 : 1), 0, Math.PI * 2);
    ctx.fillStyle = lit
      ? `rgba(255, 240, 210, ${0.85 * boost})`
      : `rgba(214, 228, 246, ${0.62 * boost})`;
    ctx.fill();
  }
}

// --- Drive ------------------------------------------------------------------------------------

let lastP = -1;
function updateDom(p) {
  if (Math.abs(p - lastP) < 0.0004) return;
  lastP = p;
  kmOut.textContent = `KM ${(12 * p).toFixed(1)}`;
  stageOut.textContent = p < 0.34 ? 'Open moor' : p < 0.7 ? 'Birch run' : 'The lantern';
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || window.pageYOffset || 0) / max);
}

function frame(now) {
  const p = progress();
  draw(p, now / 1000);
  updateDom(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
