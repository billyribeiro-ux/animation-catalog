/**
 * Curling on a big diagonal sheet. Stones are released from the hacks at the bottom left
 * and run up the sheet toward the house at the top right, curling gently as they slow.
 * The pointer is the broom: sweep anywhere and the brush polishes a low-friction
 * micro-film into the ice, spraying ice dust as it scrubs. Stones that run over the film
 * keep their speed and curl less, so a sweep laid ahead of a stone carries it farther and
 * straighter, onto the button.
 */

// --- Tunables ---------------------------------------------------------------------------------
const V0 = 866;               // px/s release speed (x K)
const FRICTION = 600;         // px/s^2 on untouched ice (x K)
const SWEEP_FRICTION = 0.10;  // share of friction left under a swept streak
const CURL = 10;              // px/s^2 sideways at full speed, unswept (x K)
const SWEEP_CURL = 0.25;      // share of curl left under a swept streak
const STREAK_W = 190;         // swept streak width, px (x K)
const STREAK_L = 150;         // swept streak length, px (x K)
const STREAK_FADE = 6.0;      // seconds a streak takes to disappear
const SWEEP_HOLD = 1.15;      // seconds the broom keeps scrubbing after the pointer stops
const RELEASE_EVERY = 3.2;    // seconds between stones
const FIRST_RELEASE = 1.45;   // seconds before the first stone leaves the hack
const STONE_R = 60;           // stone radius, px (x K)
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
const laneA = { x: 0, y: 0 };
const laneB = { x: 0, y: 0 };
const play = { x: 0, y: 0 };   // unit vector, hack -> house
const perp = { x: 0, y: 0 };   // unit vector, right of play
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
let nextRelease = FIRST_RELEASE;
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
  house.x = W * 0.695;
  house.y = H * 0.25;
  laneA.x = W * 0.1558;
  laneA.y = H * 0.9414;
  laneB.x = W * 0.1306;
  laneB.y = H * 0.8794;
  const dx = house.x - laneA.x;
  const dy = house.y - laneA.y;
  const dl = Math.hypot(dx, dy) || 1;
  play.x = dx / dl;
  play.y = dy / dl;
  perp.x = -play.y;
  perp.y = play.x;
  buildBackground();
  for (const s of stones) {
    s.x = clamp(s.x, STONE_R * K, W - STONE_R * K);
    s.y = clamp(s.y, STONE_R * K, H * 0.94);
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
  for (let i = 0; i < 640; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (0.9 + rand() * 1.6) * K;
    g.fillStyle = rand() < 0.5
      ? `rgba(150, 175, 190, ${(0.05 + rand() * 0.07).toFixed(3)})`
      : `rgba(255, 255, 255, ${(0.06 + rand() * 0.08).toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // The house: rings, button.
  const rings = [
    [165, '#3e6fae'],
    [112, '#f8fbfd'],
    [64, '#c65447'],
  ];
  for (const [r, color] of rings) {
    g.lineWidth = 10 * K;
    g.strokeStyle = color;
    g.beginPath();
    g.arc(house.x, house.y, r * K, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(70, 95, 115, 0.35)';
    g.beginPath();
    g.arc(house.x, house.y, (r + 6) * K, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#c65447';
  g.beginPath();
  g.arc(house.x, house.y, 20 * K, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f8fbfd';
  g.beginPath();
  g.arc(house.x, house.y, 8.5 * K, 0, Math.PI * 2);
  g.fill();

  // Sheet lines, laid along the diagonal run of the sheet.
  const line = (x1, y1, x2, y2, color, width) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  const along = (px, py, t) => [px + perp.x * t * K, py + perp.y * t * K];
  // Centre line: full length of the sheet, through both hacks and the button.
  line(house.x + play.x * 380 * K, house.y + play.y * 380 * K,
    house.x - play.x * 1000 * K, house.y - play.y * 1000 * K,
    'rgba(60, 85, 105, 0.45)', 2 * K);
  // Tee line through the button.
  {
    const [x1, y1] = along(house.x, house.y, -205);
    const [x2, y2] = along(house.x, house.y, 205);
    line(x1, y1, x2, y2, 'rgba(60, 85, 105, 0.45)', 2 * K);
  }
  // Back line behind the house.
  {
    const bx = house.x + play.x * 115 * K;
    const by = house.y + play.y * 115 * K;
    const [x1, y1] = along(bx, by, -135);
    const [x2, y2] = along(bx, by, 220);
    line(x1, y1, x2, y2, 'rgba(60, 85, 105, 0.45)', 2 * K);
  }
  // Hog lines across the sheet (the near one red).
  {
    const hx = house.x - play.x * 250 * K;
    const hy = house.y - play.y * 250 * K;
    const [x1, y1] = along(hx, hy, -115);
    const [x2, y2] = along(hx, hy, 330);
    line(x1, y1, x2, y2, 'rgba(184, 84, 63, 0.55)', 3 * K);
  }
  {
    const hx = house.x - play.x * 55 * K;
    const hy = house.y - play.y * 55 * K;
    const [x1, y1] = along(hx, hy, -150);
    const [x2, y2] = along(hx, hy, 260);
    line(x1, y1, x2, y2, 'rgba(60, 85, 105, 0.45)', 2.5 * K);
  }
  // Hack ticks at the release points.
  for (const lane of [laneA, laneB]) {
    const [x1, y1] = along(lane.x, lane.y, -12);
    const [x2, y2] = along(lane.x, lane.y, 12);
    line(x1, y1, x2, y2, 'rgba(50, 70, 88, 0.55)', 5 * K);
  }
}

function releaseStone() {
  shots++;
  const n = releaseN++;
  const fromA = n % 2 === 0;
  const base = fromA ? laneA : laneB;
  // First shot plays dead on the button; later shots fan out across the house.
  const off = n === 0 ? 0 : (120 + 45 * n) * K;
  const ax = house.x + perp.x * off - base.x;
  const ay = house.y + perp.y * off - base.y;
  const al = Math.hypot(ax, ay) || 1;
  stones.push({
    x: base.x,
    y: base.y,
    vx: (V0 * K * ax) / al,
    vy: (V0 * K * ay) / al,
    ang: 0,
    angV: fromA ? 2.2 : -2.2,
    team: n % 2,
    curl: fromA ? 1 : -1,
    path: [{ x: base.x, y: base.y }],
    resting: false,
    dying: false,
    fade: 1,
    speckle: [rand(), rand(), rand()],
  });
  // Make room: retire the oldest resting stone.
  const restingStones = stones.filter((s) => !s.dying);
  if (restingStones.length > STONE_MAX) {
    const oldest = restingStones.find((s) => s.resting);
    if (oldest) oldest.dying = true;
  }
}

function inStreak(x, y) {
  const w = (STREAK_W / 2) * K;
  const l = (STREAK_L / 2) * K;
  return streaks.some((s) => Math.abs(x - s.cx) < w && Math.abs(y - s.cy) < l);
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

  // Ice dust while the brush scrubs: a coarse spray thrown up off the brush.
  if (sweeping) {
    dustAcc += dt * 150;
    while (dustAcc >= 1) {
      dustAcc--;
      dust.push({
        x: broom.x + (rand() - 0.5) * 120,
        y: broom.y + (rand() - 0.5) * 20,
        vx: (rand() - 0.5) * 340,
        vy: -(60 + rand() * 280),
        r: 1.6 + rand() * 2.6,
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
    const mu = FRICTION * K * (swept ? SWEEP_FRICTION : 1);
    const ns = Math.max(0, speed - mu * dt);
    const k = ns / speed;
    s.vx *= k;
    s.vy *= k;
    const curlA = CURL * K * (speed / (V0 * K)) * (swept ? SWEEP_CURL : 1) * s.curl;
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
    if (s.y < H * 0.07 || s.x < W * 0.04 || s.x > W * 0.96) s.dying = true;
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
      const rr = STONE_R * 2 * K;
      if (d > 0 && d < rr) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = rr - d;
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
  const u = (STONE_R / 30) * K;
  ctx.save();
  ctx.globalAlpha = Math.max(0, s.fade);
  ctx.fillStyle = 'rgba(30, 45, 58, 0.22)';
  ctx.beginPath();
  ctx.ellipse(s.x + 8, s.y + 16, 52 * u, 24 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.ang);
  const body = ctx.createRadialGradient(-14, -18, 6, 0, 0, STONE_R * K);
  body.addColorStop(0, '#ab9f92');
  body.addColorStop(0.75, '#84796c');
  body.addColorStop(1, '#655c52');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * K, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 32, 26, 0.18)';
  for (let i = 0; i < 3; i++) {
    const a = s.speckle[i] * Math.PI * 2;
    const r = STONE_R * K * (0.3 + s.speckle[(i + 1) % 3] * 0.5);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 5.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  const handle = s.team === 0 ? '#c0392b' : '#d9a441';
  ctx.fillStyle = handle;
  ctx.beginPath();
  ctx.roundRect(-32 * u, -8 * u, 64 * u, 16 * u, 8 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 16 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 22, 16, 0.4)';
  ctx.lineWidth = 2.4 * u;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * K - 2, 0, Math.PI * 2);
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
    if (ct < sweepUntil && Math.hypot(broom.x - s.cx, broom.y - s.cy) < 200 * K) a = Math.max(a, 0.85);
    if (a <= 0) {
      streaks.splice(i, 1);
      continue;
    }
    const hw = (STREAK_W / 2) * K;
    const hl = (STREAK_L / 2) * K;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.roundRect(s.cx - hw, s.cy - hl, STREAK_W * K, STREAK_L * K, 30 * K);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3 * K;
    for (let n = 0; n < 3; n++) {
      const y = s.cy - hl + 32 * K + n * 42 * K;
      ctx.beginPath();
      ctx.moveTo(s.cx - hw + 16 * K, y);
      ctx.lineTo(s.cx + hw - 16 * K, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 150, 170, 0.5)';
    ctx.lineWidth = 1.4 * K;
    ctx.beginPath();
    ctx.roundRect(s.cx - hw, s.cy - hl, STREAK_W * K, STREAK_L * K, 30 * K);
    ctx.stroke();
    ctx.restore();
  }

  // Travelled paths: the run of each stone, legible as a drawn line.
  for (const s of stones) {
    if (s.path.length < 2) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.fade) * 0.4;
    ctx.strokeStyle = 'rgb(90, 112, 128)';
    ctx.lineWidth = 3 * K;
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
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.85 * (1 - age / 0.4)).toFixed(3)})`;
    ctx.fillRect(p.x + p.vx * age, p.y + p.vy * age, 3.5 * K, 3.5 * K);
  }

  // Ice dust thrown up off the brush.
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    const age = ct - p.born;
    if (age > 0.85) {
      dust.splice(i, 1);
      continue;
    }
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + 300 * age * age;
    const a = 0.95 * (1 - age / 0.85);
    ctx.fillStyle = p.r > 3
      ? `rgba(214, 228, 238, ${a.toFixed(3)})`
      : `rgba(255, 255, 255, ${a.toFixed(3)})`;
    const r = p.r * 2 * Math.max(K, 1);
    ctx.fillRect(x, y, r, r);
  }

  // The broom, scrubbing while the sweep is hot.
  const sweeping = ct < sweepUntil;
  const scrub = sweeping ? Math.sin(ct * 15) * 14 : 0;
  const bx = broom.x + scrub;
  const by = broom.y;
  ctx.save();
  ctx.fillStyle = 'rgba(40, 60, 75, 0.16)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 26, 68, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  if (sweeping) {
    // Polished glare and scrub marks at the broom's foot.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(bx, by + 8, 86, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const wx = bx - 54 + i * 30 + Math.sin(ct * 13 + i * 2.1) * 5;
      ctx.beginPath();
      ctx.moveTo(wx, by + 18);
      ctx.lineTo(wx + 20, by + 18);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 176, 196, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 58, by + 25);
    ctx.lineTo(bx + 58, by + 25);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a7660';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + 52, by + 4);
  ctx.lineTo(bx + 132, by + 112);
  ctx.stroke();
  ctx.fillStyle = '#6d5c4a';
  ctx.beginPath();
  ctx.arc(bx + 132, by + 112, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#323d44';
  ctx.strokeStyle = '#1d252b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx - 65, by - 16, 130, 32, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b8543f';
  ctx.fillRect(bx - 11, by - 16, 22, 32);
  ctx.fillStyle = 'rgba(20, 26, 30, 0.9)';
  ctx.fillRect(bx - 62, by + 14, 124, 5);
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

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  const ctForEvents = startMs ? (performance.now() - startMs) / 1000 : 0;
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
// The broom waits on the sheet beside the running lane, film already polished there.
pointer.x = W * 0.5;
pointer.y = H * 0.5;
broom.x = pointer.x;
broom.y = pointer.y;
// Stones resting where earlier ends left them, clear of the button and of the running lane.
for (const [fx, fy, ang, team] of [
  [0.5766, 0.1806, 0.6, 0],
  [0.8125, 0.3542, -0.4, 1],
  [0.6469, 0.6389, 1.2, 0],
  [0.7406, 0.5694, -1.1, 1],
  [0.8633, 0.5486, 0.3, 0],
]) {
  stones.push({
    x: W * fx,
    y: H * fy,
    vx: 0,
    vy: 0,
    ang,
    angV: 0,
    team,
    curl: 1,
    path: [{ x: W * fx, y: H * fy }],
    resting: true,
    dying: false,
    fade: 1,
    speckle: [rand(), rand(), rand()],
  });
}
streaks.push({ cx: W * 0.5, cy: H * 0.5, born: 0 });
sweepUntil = 0.9;
const firstNow = performance.now();
startMs = firstNow;
lastNow = firstNow;
render(firstNow);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
