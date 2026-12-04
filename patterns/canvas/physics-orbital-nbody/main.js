/**
 * N-body orbital dance.
 *
 * Ten gravitating bodies — a central star, six planets, one eccentric comet and a tight
 * binary pair — pull on one another with Newtonian gravity, integrated with the symplectic
 * semi-implicit Euler scheme in fixed wall-clock substeps. The canvas is never cleared:
 * a translucent veil fades it a little every frame, so each body paints its own Keplerian
 * orbit and the trails dissolve behind it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GM_STAR = 2600000;   // star gravitational parameter (mass x G), px^3/s^2
const BINARY_GM = 1250000; // gravitational parameter of each star in the binary pair
const BINARY_SEP = 74;     // binary separation at unit scale, px
const PLANET_ORBITS = [96, 140, 188, 232, 282, 330]; // orbit radii at unit scale, px
const PLANET_MASS = [46, 64, 40, 88, 34, 58];
const PLANET_ANGLES = [0.5, 1.35, 2.2, 3.05, 3.9, 4.75]; // start angles, rad
const ECC = 0.05;          // eccentricity seasoning on the starting speeds
const COMET_RADIUS = 430;  // comet start radius at unit scale, px
const COMET_SPEED = 0.62;  // fraction of circular speed: below 1 gives a long ellipse
const COMET_ANGLE = -0.22; // direction of the comet's apoapsis from the star, rad
const SOFTEN2 = 90;        // px^2 of softening so close passes stay finite
const DT = 1 / 240;        // physics substep, seconds
const MAX_DT = 0.09;       // at most this much wall-clock time integrated per frame
const TRAIL_FADE = 0.07;   // how much of the trail layer dissolves per frame
const ESCAPE = 2600;       // px from the anchor before a body is recycled into orbit
// ---------------------------------------------------------------------------------------------

const COLORS = ['#7fd8c8', '#e8896b', '#9f86ff', '#6fa7ff', '#e7c26a', '#d8e2ea'];
const COMET_COLOR = '#bff3ff';
const BINARY_COLORS = ['#ffe9b8', '#ffc9a1'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 20240;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function tint(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function makeGlow(diameter, stops) {
  const c = document.createElement('canvas');
  c.width = diameter;
  c.height = diameter;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(diameter / 2, diameter / 2, 0, diameter / 2, diameter / 2, diameter / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, diameter, diameter);
  return c;
}

const starSprite = makeGlow(150, [
  [0, '#fff8e0'],
  [0.16, '#ffd98a'],
  [0.38, 'rgba(255, 160, 60, 0.28)'],
  [1, 'rgba(255, 140, 40, 0)'],
]);
const planetSprite = (color) =>
  makeGlow(40, [
    [0, '#ffffff'],
    [0.08, color],
    [0.3, tint(color, 0.55)],
    [1, tint(color, 0)],
  ]);
const cometSprite = makeGlow(36, [
  [0, '#ffffff'],
  [0.14, COMET_COLOR],
  [0.34, tint(COMET_COLOR, 0.42)],
  [1, tint(COMET_COLOR, 0)],
]);
const binarySprites = BINARY_COLORS.map((color) =>
  makeGlow(64, [
    [0, '#ffffff'],
    [0.12, color],
    [0.34, tint(color, 0.4)],
    [1, tint(color, 0)],
  ])
);

let w = 1;
let h = 1;
let unit = 1;
const anchor = { x: 0, y: 0 };
let starsA = new Float32Array(0);
let starsB = new Float32Array(0);

const bodies = [];
let comet = null;
let simTime = 0;

function circular(radius, angle, gmCenter, speedFactor) {
  const speed = Math.sqrt(gmCenter / radius) * speedFactor;
  return {
    x: anchor.x + Math.cos(angle) * radius,
    y: anchor.y + Math.sin(angle) * radius,
    vx: -Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed,
  };
}

function buildBodies() {
  bodies.length = 0;
  unit = Math.max(0.62, Math.min(1.15, Math.min(w / 1280, h / 720)));
  anchor.x = w * 0.58;
  anchor.y = h * 0.52;
  bodies.push({ gm: GM_STAR, sprite: starSprite, x: anchor.x, y: anchor.y, vx: 0, vy: 0 });
  for (let i = 0; i < PLANET_ORBITS.length; i++) {
    const orbit = circular(PLANET_ORBITS[i] * unit, PLANET_ANGLES[i], GM_STAR, 1 + (i % 2 === 0 ? ECC : -ECC));
    bodies.push({ gm: PLANET_MASS[i], sprite: planetSprite(COLORS[i]), drawR: 0, ...orbit });
  }
  comet = { gm: 6, sprite: cometSprite, drawR: 0, ...circular(COMET_RADIUS * unit, COMET_ANGLE, GM_STAR, COMET_SPEED) };
  bodies.push(comet);
  const bx = w * 0.82;
  const by = h * 0.26;
  const sep = BINARY_SEP * unit;
  const dir = -0.9;
  const speed = Math.sqrt(BINARY_GM / (2 * sep));
  const tx = -Math.sin(dir);
  const ty = Math.cos(dir);
  bodies.push({
    gm: BINARY_GM,
    sprite: binarySprites[0],
    drawR: 0,
    x: bx + Math.cos(dir) * sep * 0.5,
    y: by + Math.sin(dir) * sep * 0.5,
    vx: tx * speed,
    vy: ty * speed,
  });
  bodies.push({
    gm: BINARY_GM,
    sprite: binarySprites[1],
    drawR: 0,
    x: bx - Math.cos(dir) * sep * 0.5,
    y: by - Math.sin(dir) * sep * 0.5,
    vx: -tx * speed,
    vy: -ty * speed,
  });
}

function buildStars() {
  const count = Math.round((w * h) / 4200);
  starsA = new Float32Array(count * 3);
  starsB = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = rand() < 0.82 ? 1 : 2;
    if (rand() < 0.55) {
      starsA[i * 3] = x;
      starsA[i * 3 + 1] = y;
      starsA[i * 3 + 2] = s;
    } else {
      starsB[i * 3] = x;
      starsB[i * 3 + 1] = y;
      starsB[i * 3 + 2] = s;
    }
  }
}

function layout() {
  const prevX = anchor.x;
  const prevY = anchor.y;
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildStars();
  if (bodies.length === 0) {
    buildBodies();
  } else {
    const px = w * 0.58;
    const py = h * 0.52;
    const dx = px - prevX;
    const dy = py - prevY;
    for (const b of bodies) {
      b.x += dx;
      b.y += dy;
    }
    anchor.x = px;
    anchor.y = py;
  }
  ctx.fillStyle = '#06070d';
  ctx.fillRect(0, 0, w, h);
}

const ax = new Float32Array(16);
const ay = new Float32Array(16);

function accels() {
  const n = bodies.length;
  ax.fill(0, 0, n);
  ay.fill(0, 0, n);
  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      const dx = bj.x - bi.x;
      const dy = bj.y - bi.y;
      const d2 = dx * dx + dy * dy + SOFTEN2;
      const inv = 1 / (d2 * Math.sqrt(d2));
      ax[i] += bj.gm * dx * inv;
      ay[i] += bj.gm * dy * inv;
      ax[j] -= bi.gm * dx * inv;
      ay[j] -= bi.gm * dy * inv;
    }
  }
}

function recycle() {
  for (const b of bodies) {
    const dx = b.x - anchor.x;
    const dy = b.y - anchor.y;
    const lost = !Number.isFinite(b.x + b.y + b.vx + b.vy) || dx * dx + dy * dy > ESCAPE * ESCAPE;
    if (lost) {
      const orbit = circular((150 + rand() * 180) * unit, rand() * Math.PI * 2, GM_STAR, 1);
      b.x = orbit.x;
      b.y = orbit.y;
      b.vx = orbit.vx;
      b.vy = orbit.vy;
    }
  }
}

function step(dtWall) {
  const n = bodies.length;
  let steps = Math.ceil(dtWall / DT);
  const maxSteps = Math.ceil(MAX_DT / DT);
  if (steps > maxSteps) steps = maxSteps;
  if (steps < 1) steps = 1;
  for (let s = 0; s < steps; s++) {
    accels();
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      b.vx += ax[i] * DT;
      b.vy += ay[i] * DT;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
    }
    simTime += DT;
  }
  recycle();
}

function drawStars(list) {
  for (let i = 0; i < list.length; i += 3) {
    if (list[i + 2] === 0) continue;
    ctx.fillRect(list[i], list[i + 1], list[i + 2], list[i + 2]);
  }
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(6, 7, 13, ${TRAIL_FADE})`;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d7dde8';
  ctx.globalAlpha = 0.22;
  drawStars(starsA);
  ctx.globalAlpha = 0.5;
  drawStars(starsB);
  ctx.globalAlpha = 1;

  ctx.globalCompositeOperation = 'lighter';
  for (const b of bodies) {
    ctx.drawImage(b.sprite, b.x - b.sprite.width / 2, b.y - b.sprite.height / 2);
  }
  if (comet) {
    ctx.strokeStyle = tint(COMET_COLOR, 0.45);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(comet.x, comet.y);
    ctx.lineTo(comet.x - comet.vx * 0.1, comet.y - comet.vy * 0.1);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  const sec = simTime.toFixed(1).padStart(5, '0');
  const pairs = (bodies.length * (bodies.length - 1)) / 2;
  readout.textContent = `t + ${sec}s · ${bodies.length} bodies · ${pairs} pairs`;
}

layout();
buildBodies();
step(1 / 60);
render();

let last = performance.now();
function frame(now) {
  const dtWall = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
  last = now;
  step(dtWall);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
