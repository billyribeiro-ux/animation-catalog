/**
 * Space Invaders discrete step march with two-frame pixel sprites, row drops, and laser fire.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INVADER_COLS = 9;
const INVADER_ROWS = 5;
const STEP_INTERVAL = 0.24; // seconds per discrete formation march beat
const STEP_X = 16; // horizontal pixels per beat at reference scale
const DROP_Y = 26; // vertical drop pixels when hitting a side wall
// ---------------------------------------------------------------------------------------------

// Two-frame 11x8 pixel bitmaps for the three classic invader tiers.
const SPRITES = [
  // Tier 0: Squid (magenta)
  [
    [
      '....###....',
      '..#######..',
      '.#########.',
      '###.###.###',
      '###########',
      '...##.##...',
      '..##...##..',
      '.##.....##.',
    ],
    [
      '....###....',
      '..#######..',
      '.#########.',
      '###.###.###',
      '###########',
      '..##...##..',
      '.##..#..##.',
      '..#.....#..',
    ],
  ],
  // Tier 1: Crab (cyan)
  [
    [
      '..#.....#..',
      '...#...#...',
      '..#######..',
      '.##.###.##.',
      '###########',
      '#.#######.#',
      '#.#.....#.#',
      '...##.##...',
    ],
    [
      '..#.....#..',
      '#..#...#..#',
      '#.#######.#',
      '###.###.###',
      '###########',
      '.#########.',
      '..#.....#..',
      '.#.......#.',
    ],
  ],
  // Tier 2: Octopus (lime)
  [
    [
      '...#####...',
      '.#########.',
      '###########',
      '###.###.###',
      '###########',
      '..###.###..',
      '.##..#..##.',
      '##.......##',
    ],
    [
      '...#####...',
      '.#########.',
      '###########',
      '###.###.###',
      '###########',
      '...##.##...',
      '..##...##..',
      '...##.##...',
    ],
  ],
];

const TIER_COLORS = ['#f472b6', '#38bdf8', '#a3e635'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const activeEl = document.querySelector('[data-active]');
const rankEl = document.querySelector('[data-rank]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 7331;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let scale = 1;
const arena = { x: 500, y: 44, w: 730, h: 632 };

let invaders = [];
let marchDir = 1;
let marchPose = 0;
let marchClock = 0;
let rankDrops = 0;
let dropFlash = 0;

const cannon = { x: 0, y: 0, targetX: 0, fireTimer: 0 };
let shots = [];
let enemyShots = [];
let pops = [];

function spawnWave() {
  invaders = [];
  const gapX = Math.round(52 * scale);
  const gapY = Math.round(44 * scale);
  const startX = arena.x + arena.w - Math.round(56 * scale) - (INVADER_COLS - 1) * gapX;
  const startY = arena.y + Math.round(56 * scale);
  for (let r = 0; r < INVADER_ROWS; r++) {
    const tier = r === 0 ? 0 : r < 3 ? 1 : 2;
    for (let c = 0; c < INVADER_COLS; c++) {
      invaders.push({
        x: startX + c * gapX,
        y: startY + r * gapY,
        tier,
        alive: true,
      });
    }
  }
  marchDir = 1;
  marchPose = 0;
  marchClock = 0;
  rankDrops = 1;
  dropFlash = 0;
  shots = [];
  enemyShots = [];
  pops = [];
  cannon.x = arena.x + arena.w * 0.5;
  cannon.y = arena.y + arena.h - Math.round(38 * scale);
  cannon.targetX = cannon.x;
  cannon.fireTimer = 0.2;
}

function stepFormation() {
  marchPose = 1 - marchPose;
  const pad = Math.round(32 * scale);
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let aliveCount = 0;

  for (let i = 0; i < invaders.length; i++) {
    const inv = invaders[i];
    if (!inv.alive) continue;
    aliveCount++;
    if (inv.x < minX) minX = inv.x;
    if (inv.x > maxX) maxX = inv.x;
    if (inv.y > maxY) maxY = inv.y;
  }

  if (aliveCount < 8 || maxY > cannon.y - 95 * scale) {
    spawnWave();
    return;
  }

  const nextHitRight = marchDir > 0 && maxX + STEP_X * scale > arena.x + arena.w - pad;
  const nextHitLeft = marchDir < 0 && minX - STEP_X * scale < arena.x + pad;

  if (nextHitRight || nextHitLeft) {
    marchDir = -marchDir;
    rankDrops++;
    dropFlash = 1;
    for (let i = 0; i < invaders.length; i++) {
      if (invaders[i].alive) invaders[i].y += DROP_Y * scale;
    }
  } else {
    const dx = marchDir * STEP_X * scale;
    for (let i = 0; i < invaders.length; i++) {
      if (invaders[i].alive) invaders[i].x += dx;
    }
  }

  // Occasional downward alien bolt from a bottom-row invader.
  const living = invaders.filter((i) => i.alive);
  if (living.length > 0 && rand() < 0.48) {
    const shooter = living[Math.floor(rand() * living.length)];
    enemyShots.push({ x: shooter.x, y: shooter.y + 14 * scale, vy: 270 * scale });
  }
}

function step(dt) {
  marchClock += dt;
  const aliveCount = invaders.reduce((acc, v) => acc + (v.alive ? 1 : 0), 0);
  const tempo = Math.max(0.11, STEP_INTERVAL * (0.55 + 0.45 * (aliveCount / (INVADER_COLS * INVADER_ROWS))));
  if (marchClock >= tempo) {
    marchClock -= tempo;
    stepFormation();
  }
  dropFlash = Math.max(0, dropFlash - dt * 2.2);

  // Autonomous cannon aims beneath a live invader and fires rhythmic bolts.
  const living = invaders.filter((v) => v.alive);
  if (living.length > 0 && Math.abs(cannon.targetX - cannon.x) < 10 * scale) {
    const pick = living[Math.floor(rand() * living.length)];
    cannon.targetX = Math.max(arena.x + 36 * scale, Math.min(arena.x + arena.w - 36 * scale, pick.x));
  }
  const dx = cannon.targetX - cannon.x;
  cannon.x += Math.sign(dx) * Math.min(Math.abs(dx), 290 * scale * dt);

  cannon.fireTimer -= dt;
  if (cannon.fireTimer <= 0) {
    shots.push({ x: cannon.x, y: cannon.y - 14 * scale, vy: -580 * scale });
    cannon.fireTimer = 0.52;
  }

  // Advance player shots & check invader hits.
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.y += s.vy * dt;
    let hit = false;
    for (let j = 0; j < invaders.length; j++) {
      const inv = invaders[j];
      if (!inv.alive) continue;
      if (Math.abs(s.x - inv.x) < 17 * scale && Math.abs(s.y - inv.y) < 13 * scale) {
        inv.alive = false;
        hit = true;
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + rand() * 0.4;
          const spd = (65 + rand() * 140) * scale;
          pops.push({
            x: inv.x,
            y: inv.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: (3 + rand() * 3) * scale,
            color: TIER_COLORS[inv.tier],
            life: 1,
          });
        }
        break;
      }
    }
    if (hit || s.y < arena.y + 10) shots.splice(i, 1);
  }

  for (let i = enemyShots.length - 1; i >= 0; i--) {
    enemyShots[i].y += enemyShots[i].vy * dt;
    if (enemyShots[i].y > arena.y + arena.h - 14) enemyShots.splice(i, 1);
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 2.1;
    if (p.life <= 0) pops.splice(i, 1);
  }
}

function drawSprite(cx, cy, tier, pose, px) {
  const rows = SPRITES[tier][pose];
  const w = rows[0].length * px;
  const h = rows.length * px;
  const ox = Math.round(cx - w * 0.5);
  const oy = Math.round(cy - h * 0.5);
  ctx.fillStyle = TIER_COLORS[tier];
  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    for (let c = 0; c < line.length; c++) {
      if (line[c] === '#') ctx.fillRect(ox + c * px, oy + r * px, px, px);
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const margin = Math.round(42 * scale);
  arena.x = Math.round(width * 0.39);
  arena.y = margin;
  arena.w = Math.max(360, width - arena.x - margin);
  arena.h = Math.max(320, height - margin * 2);

  seed = 7331;
  spawnWave();
  // Warm up 1.3s so the formation is mid-march, dropping rows and trading fire on frame 0.
  for (let i = 0; i < 78; i++) step(STEP);
}

function draw() {
  ctx.fillStyle = '#090714';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 14 * scale);
  ctx.fillStyle = '#100c22';
  ctx.fill();
  ctx.strokeStyle = dropFlash > 0.05 ? `rgba(244, 114, 182, ${0.22 + dropFlash * 0.55})` : 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Subtle horizontal scanline bands.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  for (let sy = arena.y; sy < arena.y + arena.h; sy += 6) {
    ctx.fillRect(arena.x, sy, arena.w, 2);
  }

  // Row-drop flash edge indicator.
  if (dropFlash > 0.05) {
    ctx.fillStyle = `rgba(244, 114, 182, ${dropFlash * 0.12})`;
    ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
  }

  // Four protective pixel shields above the cannon.
  const shieldY = cannon.y - Math.round(54 * scale);
  ctx.fillStyle = 'rgba(163, 230, 53, 0.34)';
  for (let s = 0; s < 4; s++) {
    const sx = arena.x + arena.w * (0.16 + s * 0.226);
    const sw = Math.round(48 * scale);
    const sh = Math.round(18 * scale);
    ctx.beginPath();
    ctx.roundRect(sx - sw * 0.5, shieldY, sw, sh, [6 * scale, 6 * scale, 0, 0]);
    ctx.fill();
  }

  // Pixel invader grid.
  const px = Math.max(2, Math.round(3 * scale));
  let alive = 0;
  for (let i = 0; i < invaders.length; i++) {
    const inv = invaders[i];
    if (!inv.alive) continue;
    alive++;
    drawSprite(inv.x, inv.y, inv.tier, marchPose, px);
  }

  // Enemy zigzag bolts.
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 2.2 * scale;
  for (let i = 0; i < enemyShots.length; i++) {
    const e = enemyShots[i];
    ctx.beginPath();
    ctx.moveTo(e.x - 3 * scale, e.y - 8 * scale);
    ctx.lineTo(e.x + 3 * scale, e.y - 2 * scale);
    ctx.lineTo(e.x - 3 * scale, e.y + 4 * scale);
    ctx.lineTo(e.x + 3 * scale, e.y + 10 * scale);
    ctx.stroke();
  }

  // Player plasma bolts.
  ctx.fillStyle = '#e0f2fe';
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    ctx.fillRect(s.x - 1.5 * scale, s.y - 10 * scale, 3 * scale, 18 * scale);
  }

  // Pixel explosions.
  for (let i = 0; i < pops.length; i++) {
    const p = pops[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    ctx.restore();
  }

  // Defender pixel cannon.
  ctx.fillStyle = '#a3e635';
  const cw = Math.round(36 * scale);
  const ch = Math.round(11 * scale);
  ctx.fillRect(cannon.x - cw * 0.5, cannon.y, cw, ch);
  ctx.fillRect(cannon.x - cw * 0.24, cannon.y - Math.round(6 * scale), cw * 0.48, Math.round(6 * scale));
  ctx.fillRect(cannon.x - Math.round(3 * scale), cannon.y - Math.round(12 * scale), Math.round(6 * scale), Math.round(7 * scale));

  // Ground line.
  ctx.fillStyle = 'rgba(163, 230, 53, 0.4)';
  ctx.fillRect(arena.x + 18 * scale, cannon.y + ch + 10 * scale, arena.w - 36 * scale, 2);

  ctx.restore();

  activeEl.textContent = `${String(alive).padStart(2, '0')} / ${INVADER_COLS * INVADER_ROWS}`;
  rankEl.textContent = `TIER ${String(rankDrops).padStart(2, '0')}`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
