/**
 * Curling with a sweepable sheet. Stones are released down the sheet every few seconds
 * and curl toward the centre line as they slow. The pointer is the broom: sweep anywhere
 * and the brush polishes a low-friction micro-film into the ice — stones that run over
 * it keep their speed and curl less, so a sweep ahead of the stone steers it. Ice dust
 * sprays off the brush while it scrubs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const V0 = 300;               // px/s release speed
const FRICTION = 92;          // px/s^2 on untouched ice
const SWEEP_FRICTION = 0.72;  // share of friction left under a swept streak
const CURL = 34;              // px/s^2 sideways at full speed, unswept
const SWEEP_CURL = 0.25;      // share of curl left under a swept streak
const STREAK_W = 150;         // swept streak width, px
const STREAK_L = 310;         // swept streak length, px
const STREAK_FADE = 6.0;      // seconds a streak takes to disappear
const SWEEP_HOLD = 1.15;      // seconds the broom keeps scrubbing after the pointer stops
const RELEASE_EVERY = 2.6;    // seconds between stones
const STONE_R = 30;           // stone radius, px
const STONE_MAX = 9;          // stones kept on the sheet
const REST_SPEED = 12;        // px/s below which a stone stops
const AIM_EASE = 9.0;         // how fast the broom chases the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const rand = Math.random;

let W = 1, H = 1, K = 1, bg = null;
const house = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };
const broom = { x: 0, y: 0 };
const stones = [];
const streaks = [];
const dust = [];
const sparks = [];
let ct = 0;
let startMs = 0;
let lastNow = 0;
let sweepUntil = -1;
let dustAcc = 0;
let nextRelease = 0.4;
let releaseN = 0;
let shots = 0;
let contacts = 0;
let readoutText = '';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  K = Math.min(W, H) / 720;
  house.x = W * 0.56;
  house.y = H * 0.3;
  buildBackground();
  for (const s of stones) {
    s.x = clamp(s.x, STONE_R, W - STONE_R);
    s.y = clamp(s.y, STONE_R, H * 0.94);
  }
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Ice base.
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#e9eff3');
  base.addColorStop(1, '#d3dee5');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // Frost patches in the corners.
  const frost = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  frost(W * 0.06, H * 0.08, H * 0.4, 0.35);
  frost(W * 0.96, H * 0.9, H * 0.45, 0.3);
  frost(W * 0.9, H * 0.05, H * 0.3, 0.22);
  frost(W * 0.02, H * 0.75, H * 0.3, 0.25);

  // Pebble: the fine bead of water droplets the stone rides on.
  for (let i = 0; i < 520; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (0.8 + rand() * 1.4) * K;
    g.fillStyle = rand() < 0.5
      ? `rgba(150, 175, 190, ${(0.05 + rand() * 0.07).toFixed(3)})`
      : `rgba(255, 255, 255, ${(0.06 + rand() * 0.08).toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // The house: rings, button.
  const rings = [
    [140, '#3e6fae'],
    [96, '#f8fbfd'],
    [56, '#c65447'],
  ];
  for (const [r, color] of rings) {
    g.lineWidth = 9 * K;
    g.strokeStyle = color;
    g.beginPath();
    g.arc(house.x, house.y, r * K, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(70, 95, 115, 0.35)';
    g.beginPath();
    g.arc(house.x, house.y, (r + 5) * K, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#c65447';
  g.beginPath();
  g.arc(house.x, house.y, 16 * K, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f8fbfd';
  g.beginPath();
  g.arc(house.x, house.y, 7 * K, 0, Math.PI * 2);
  g.fill();

  // Sheet lines: centre, tee, back, hog.
  const line = (x1, y1, x2, y2, color, width) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  line(house.x, H * 0.05, house.x, H * 0.97, 'rgba(60, 85, 105, 0.45)', 2 * K);
  line(house.x - 150 * K, house.y, house.x + 150 * K, house.y, 'rgba(60, 85, 105, 0.45)', 2 * K);
  line(house.x - 160 * K, H * 0.1, house.x + 160 * K, H * 0.1, 'rgba(60, 85, 105, 0.45)', 2 * K);
  line(W * 0.16, H * 0.8, W * 0.86, H * 0.8, 'rgba(184, 84, 63, 0.55)', 3 * K);
  line(W * 0.08, H * 0.04, W * 0.08, H * 0.96, 'rgba(60, 85, 105, 0.22)', 1.5 * K);
  line(W * 0.92, H * 0.04, W * 0.92, H * 0.96, 'rgba(60, 85, 105, 0.22)', 1.5 * K);

  // Hack ticks at the release points.
  for (const rx of [house.x - W * 0.1, house.x + W * 0.05]) {
    g.fillStyle = 'rgba(50, 70, 88, 0.5)';
    g.fillRect(rx - 9 * K, H * 0.955, 18 * K, 4 * K);
  }
}

function releaseStone() {
  shots++;
  const left = releaseN % 2 === 0;
  const x = left ? house.x - W * 0.1 : house.x + W * 0.05;
  stones.push({
    x,
    y: H * 0.94,
    vx: 0,
    vy: -V0,
    ang: 0,
    angV: left ? 2.2 : -2.2,
    team: releaseN % 2,
    curl: left ? 1 : -1,
    path: [{ x, y: H * 0.94 }],
    resting: false,
    dying: false,
    fade: 1,
    speckle: [rand(), rand(), rand()],
  });
  releaseN++;
  // Make room: retire the oldest resting stone.
  const restingStones = stones.filter((s) => !s.dying);
  if (restingStones.length > STONE_MAX) {
    const oldest = restingStones.find((s) => s.resting);
    if (oldest) oldest.dying = true;
  }
}

function inStreak(x, y) {
  return streaks.some((s) => Math.abs(x - s.cx) < STREAK_W / 2 && Math.abs(y - s.cy) < STREAK_L / 2);
}

function update(dt) {
  // Broom chases the pointer.
  const e = 1 - Math.exp(-AIM_EASE * dt);
  broom.x += (pointer.x - broom.x) * e;
  broom.y += (pointer.y - broom.y) * e;
  const sweeping = ct < sweepUntil;

  // New stones.
  if (ct >= nextRelease) {
    releaseStone();
    nextRelease += RELEASE_EVERY;
  }

  // Ice dust while the brush scrubs.
  if (sweeping) {
    dustAcc += dt * 75;
    while (dustAcc >= 1) {
      dustAcc--;
      dust.push({
        x: broom.x + (rand() - 0.5) * 100,
        y: broom.y + (rand() - 0.5) * 22,
        vx: (rand() - 0.5) * 280,
        vy: (rand() - 0.5) * 170 - 25,
        born: ct,
      });
    }
  }

  // Stones.
  for (const s of stones) {
    if (s.dying) {
      s.fade -= dt * 1.6;
      continue;
    }
    if (s.resting) continue;
    const speed = Math.hypot(s.vx, s.vy) || 0.0001;
    const swept = inStreak(s.x, s.y);
    const mu = FRICTION * (swept ? SWEEP_FRICTION : 1);
    const ns = Math.max(0, speed - mu * dt);
    const k = ns / speed;
    s.vx *= k;
    s.vy *= k;
    const curlA = CURL * (speed / V0) * (swept ? SWEEP_CURL : 1) * s.curl;
    const px = -s.vy / speed;
    const py = s.vx / speed;
    s.vx += px * curlA * dt;
    s.vy += py * curlA * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.ang += s.angV * dt;
    const last = s.path[s.path.length - 1];
    if (Math.hypot(s.x - last.x, s.y - last.y) > 7) {
      s.path.push({ x: s.x, y: s.y });
      if (s.path.length > 500) s.path.shift();
    }
    if (ns < REST_SPEED) {
      s.resting = true;
      s.vx = s.vy = 0;
    }
    if (s.y < H * 0.085 || s.x < W * 0.05 || s.x > W * 0.95) s.dying = true;
  }

  // Stone-on-stone collisions (equal mass, slight restitution).
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.dying || b.dying || a.fade < 0.9 || b.fade < 0.9) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < STONE_R * 2) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = STONE_R * 2 - d;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const jimp = (rel * 1.86) / 2;
          a.vx -= jimp * nx;
          a.vy -= jimp * ny;
          b.vx += jimp * nx;
          b.vy += jimp * ny;
          a.angV += (rand() - 0.5) * 6;
          b.angV += (rand() - 0.5) * 6;
          a.resting = b.resting = false;
          if (rel > 60) {
            contacts++;
            for (let n = 0; n < 6; n++) {
              sparks.push({
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
                vx: (rand() - 0.5) * 220,
                vy: (rand() - 0.5) * 220,
                born: ct,
              });
            }
          }
        }
      }
    }
  }

  for (let i = stones.length - 1; i >= 0; i--) {
    if (stones[i].dying && stones[i].fade <= 0) stones.splice(i, 1);
  }
}

function drawStone(s) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, s.fade);
  ctx.fillStyle = 'rgba(30, 45, 58, 0.22)';
  ctx.beginPath();
  ctx.ellipse(s.x + 4, s.y + 8, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.ang);
  const body = ctx.createRadialGradient(-7, -9, 3, 0, 0, STONE_R);
  body.addColorStop(0, '#ab9f92');
  body.addColorStop(0.75, '#84796c');
  body.addColorStop(1, '#655c52');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 32, 26, 0.18)';
  for (let i = 0; i < 3; i++) {
    const a = s.speckle[i] * Math.PI * 2;
    const r = STONE_R * (0.3 + s.speckle[(i + 1) % 3] * 0.5);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const handle = s.team === 0 ? '#c0392b' : '#d9a441';
  ctx.fillStyle = handle;
  ctx.beginPath();
  ctx.roundRect(-16, -4, 32, 8, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 22, 16, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function render(nowMs) {
  if (!startMs) {
    startMs = nowMs;
    lastNow = nowMs;
  }
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  ct = (nowMs - startMs) / 1000; // seconds, one clock for everything
  update(dt);

  ctx.drawImage(bg, 0, 0, W, H);

  // Swept streaks: the polished micro-film.
  for (let i = streaks.length - 1; i >= 0; i--) {
    const s = streaks[i];
    const age = ct - s.born;
    let a = clamp(1 - age / STREAK_FADE, 0, 1);
    if (ct < sweepUntil && Math.hypot(broom.x - s.cx, broom.y - s.cy) < 150) a = Math.max(a, 0.85);
    if (a <= 0) {
      streaks.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.roundRect(s.cx - STREAK_W / 2, s.cy - STREAK_L / 2, STREAK_W, STREAK_L, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170, 198, 214, 0.5)';
    ctx.lineWidth = 1.4;
    for (let n = 0; n < 4; n++) {
      const y = s.cy - STREAK_L / 2 + 34 + n * 58;
      ctx.beginPath();
      ctx.moveTo(s.cx - STREAK_W / 2 + 12, y);
      ctx.lineTo(s.cx + STREAK_W / 2 - 12, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 150, 170, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(s.cx - STREAK_W / 2, s.cy - STREAK_L / 2, STREAK_W, STREAK_L, 32);
    ctx.stroke();
    ctx.restore();
  }

  // Travelled paths: the curl is legible as a drawn line.
  for (const s of stones) {
    if (s.path.length < 2) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.fade) * 0.4;
    ctx.strokeStyle = 'rgb(90, 112, 128)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.path[0].x, s.path[0].y);
    for (const p of s.path) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
  }

  for (const s of stones) drawStone(s);

  // Chip sparks.
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    const age = ct - p.born;
    if (age > 0.4) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.8 * (1 - age / 0.4)).toFixed(3)})`;
    ctx.fillRect(p.x + p.vx * age, p.y + p.vy * age, 2.4, 2.4);
  }

  // Ice dust off the brush.
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    const age = ct - p.born;
    if (age > 0.6) {
      dust.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.85 * (1 - age / 0.6)).toFixed(3)})`;
    ctx.fillRect(p.x + p.vx * age, p.y + p.vy * age + 110 * age * age, 3, 3);
  }

  // The broom, scrubbing while the sweep is hot.
  const sweeping = ct < sweepUntil;
  const scrub = sweeping ? Math.sin(ct * 15) * 14 : 0;
  const bx = broom.x + scrub;
  const by = broom.y;
  ctx.save();
  ctx.fillStyle = 'rgba(40, 60, 75, 0.16)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 20, 58, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  if (sweeping) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.roundRect(bx - 56, by - 16, 112, 32, 14);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a7660';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + 40, by + 2);
  ctx.lineTo(bx + 112, by + 100);
  ctx.stroke();
  ctx.fillStyle = '#6d5c4a';
  ctx.beginPath();
  ctx.arc(bx + 112, by + 100, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#323d44';
  ctx.strokeStyle = '#1d252b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx - 58, by - 12, 116, 26, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b8543f';
  ctx.fillRect(bx - 10, by - 12, 20, 26);
  ctx.fillStyle = 'rgba(20, 26, 30, 0.9)';
  ctx.fillRect(bx - 56, by + 12, 112, 5);
  ctx.restore();

  const state = ct < sweepUntil ? 'SWEEP HOT' : 'ICE SET';
  setReadout(`SHOT ${String(shots).padStart(2, '0')} · CONTACTS ${String(contacts).padStart(2, '0')} · ${state}`);
}

function setReadout(text) {
  if (text !== readoutText) {
    readoutText = text;
    readout.textContent = text;
  }
}

let ctForEvents = 0;
window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  ctForEvents = startMs ? (performance.now() - startMs) / 1000 : 0;
  sweepUntil = ctForEvents + SWEEP_HOLD;
  const last = streaks[streaks.length - 1];
  if (last && Math.hypot(pointer.x - last.cx, pointer.y - last.cy) < 150) {
    last.cx = pointer.x;
    last.cy = pointer.y;
    last.born = ctForEvents;
  } else {
    streaks.push({ cx: pointer.x, cy: pointer.y, born: ctForEvents });
    if (streaks.length > 3) streaks.shift();
  }
});
window.addEventListener('resize', layout);

layout();
pointer.x = W * 0.5;
pointer.y = H * 0.5;
broom.x = pointer.x;
broom.y = pointer.y;
// Stones already resting in the house from earlier ends, and a sweep already hot at centre.
for (const [x, y, ang, team] of [
  [house.x - 34, house.y + 22, 0.6, 0],
  [house.x + 46, house.y - 38, -0.4, 1],
  [house.x + 8, house.y - 6, 1.2, 0],
]) {
  stones.push({ x, y, vx: 0, vy: 0, ang, angV: 0, team, curl: 1, path: [{ x, y }], resting: true, dying: false, fade: 1, speckle: [rand(), rand(), rand()] });
}
streaks.push({ cx: W * 0.5, cy: H * 0.5, born: 0 });
sweepUntil = 1.4;
const firstNow = performance.now();
startMs = firstNow;
lastNow = firstNow;
render(firstNow);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
