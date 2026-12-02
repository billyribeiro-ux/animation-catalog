/**
 * Fractal tree. The tree is built once as a flat list of branches, each remembering its parent,
 * and every frame the list is walked parent-first so each branch starts where its parent ends.
 * A GSAP timeline owns the life cycle (grow, bloom, leaf fall, withdraw); the clock owns the wind.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 8; // levels of branching
const SPREAD = 0.5; // radians a child turns away from its parent
const SHRINK = 0.72; // share of its parent's length a branch keeps
const TRUNK = 0.23; // trunk length as a share of the hero height
const TRUNK_X = 0.64; // where the trunk stands, across the hero
const THIRD = 0.3; // chance of a third child below the first two levels
const SPAN = 0.3; // share of the growth an individual branch takes to reach full length
const SWAY = 0.06; // wind strength: radians the outermost tips rock, before the level factor
const GROW = 4.2; // seconds for the tree to reach full size
const BLOOM = 1.4; // seconds the leaves take to come out
const HOLD = 5; // seconds the full canopy sways before the leaves fall
const FALL = 4; // seconds the leaves take to fall
const WITHDRAW = 1.2; // seconds the bare tree takes to sink back into the ground
const START_AT = 4.5; // seconds into the cycle when the page opens
const WIDTHS = [11, 7.5, 5, 3.4, 2.4, 1.7, 1.2, 0.9, 0.7]; // stroke width per level
const LEAF = [2.4, 4.8]; // px radius range of a leaf
const LEAF_RGB = ['255, 198, 92', '255, 154, 60', '255, 107, 74', '255, 217, 138'];
const FLIES = 26; // fireflies drifting through the dusk
const STARS = 90; // stars in the upper sky
const PALETTE = { bark: '#120c18', ground: '#0d0912', star: '#f6ead8', fly: '#ffe9a8' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const levelOut = document.querySelector('[data-level]');
const branchesOut = document.querySelector('[data-branches]');
const leavesOut = document.querySelector('[data-leaves]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 3;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The tree: parents always come before their children in the list.
const MAX = 4096;
const angle = new Float32Array(MAX);
const length = new Float32Array(MAX);
const depth = new Uint8Array(MAX);
const parent = new Int16Array(MAX);
const birth = new Float32Array(MAX);
const phase = new Float32Array(MAX);
const grown = new Float32Array(MAX);
const leafOf = new Int16Array(MAX);
const x0 = new Float32Array(MAX);
const y0 = new Float32Array(MAX);
const x1 = new Float32Array(MAX);
const y1 = new Float32Array(MAX);
let count = 0;
let leaves = 0;

function branch(from, heading, reach, level) {
  const index = count++;
  parent[index] = from;
  angle[index] = heading;
  length[index] = reach;
  depth[index] = level;
  birth[index] = ((DEPTH - level) / DEPTH) * (1 - SPAN);
  phase[index] = random() * TAU;
  leafOf[index] = -1;
  if (level === 0) {
    leafOf[index] = leaves++;
    return;
  }
  const kids = level < DEPTH - 1 && random() < THIRD ? 3 : 2;
  for (let kid = 0; kid < kids; kid++) {
    const turn = kids === 2 ? (kid ? 1 : -1) * SPREAD * (0.7 + random() * 0.7) : (kid - 1) * SPREAD * (0.8 + random() * 0.5);
    branch(index, heading + turn, reach * SHRINK * (0.88 + random() * 0.24), level - 1);
  }
}
branch(-1, -Math.PI / 2, 1, DEPTH);

// One record per leaf, in the order the tips were met.
const MAX_LEAVES = 2048;
const GROUPS = 6 * LEAF_RGB.length; // leaves are drawn in batches of colour × opacity
const leafX = new Float32Array(MAX_LEAVES);
const leafY = new Float32Array(MAX_LEAVES);
const leafR = new Float32Array(MAX_LEAVES);
const leafSpeed = new Float32Array(MAX_LEAVES);
const leafDelay = new Float32Array(MAX_LEAVES);
const leafColor = new Uint8Array(MAX_LEAVES);
const bucketCount = new Uint16Array(GROUPS);
const bucketList = new Int16Array(GROUPS * MAX_LEAVES);
const leafStyles = [];
for (let group = 0; group < GROUPS; group++) {
  leafStyles.push(`rgba(${LEAF_RGB[(group / 6) | 0]}, ${((group % 6) + 0.5) / 6})`);
}
for (let leaf = 0; leaf < leaves; leaf++) {
  leafX[leaf] = (random() - 0.5) * 16;
  leafY[leaf] = (random() - 0.5) * 16;
  leafR[leaf] = LEAF[0] + random() * (LEAF[1] - LEAF[0]);
  leafSpeed[leaf] = 0.7 + random() * 0.8;
  leafDelay[leaf] = random() * 0.6;
  leafColor[leaf] = Math.floor(random() * LEAF_RGB.length);
}

// Dusk life: stars that twinkle and fireflies that wander, both read straight off the clock.
const starX = new Float32Array(STARS);
const starY = new Float32Array(STARS);
const starPhase = new Float32Array(STARS);
const starSpeed = new Float32Array(STARS);
for (let index = 0; index < STARS; index++) {
  starX[index] = random();
  starY[index] = random() * 0.6;
  starPhase[index] = random() * TAU;
  starSpeed[index] = 0.6 + random() * 1.6;
}
const flyX = new Float32Array(FLIES);
const flyY = new Float32Array(FLIES);
const flyPhase = new Float32Array(FLIES);
for (let index = 0; index < FLIES; index++) {
  flyX[index] = random();
  flyY[index] = 0.45 + random() * 0.45;
  flyPhase[index] = random() * TAU;
}

// GSAP owns the life cycle; the canvas only ever reads these three numbers.
const state = { grow: 0, leaf: 0, fall: 0 };
const cycle = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
cycle
  .to(state, { grow: 1, duration: GROW, ease: 'power1.inOut' })
  .to(state, { leaf: 1, duration: BLOOM, ease: 'power2.out' }, GROW - BLOOM + 0.2)
  .to(state, { fall: 1, duration: FALL, ease: 'power1.in' }, GROW + HOLD)
  .to(state, { grow: 0, duration: WITHDRAW, ease: 'power2.inOut' }, GROW + HOLD + FALL)
  .set(state, { leaf: 0, fall: 0 });
cycle.time(START_AT);

let width = 1;
let height = 1;
let unit = 1;
let baseX = 0;
let baseY = 0;
let sky = null;
let glow = null;
let shownLevel = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, height / 720));
  baseX = width * (width < 900 ? 0.5 : TRUNK_X);
  baseY = height - 56 * unit;
  sky = ctx.createLinearGradient(0, 0, 0, baseY);
  sky.addColorStop(0, '#1b1a3d');
  sky.addColorStop(0.5, '#552962');
  sky.addColorStop(0.82, '#c75a52');
  sky.addColorStop(1, '#f3a46c');
  glow = ctx.createRadialGradient(baseX - 230 * unit, baseY - 20 * unit, 0, baseX - 230 * unit, baseY - 20 * unit, 300 * unit);
  glow.addColorStop(0, 'rgba(255, 214, 150, 0.6)');
  glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  branchesOut.textContent = String(count).padStart(4, '0');
  leavesOut.textContent = String(leaves).padStart(3, '0');
}

function render(now) {
  // Walk the tree: every branch inherits its start from its parent's tip and bends in the wind.
  const reach = TRUNK * height;
  for (let index = 0; index < count; index++) {
    const from = parent[index];
    const level = DEPTH - depth[index];
    const t = Math.max(0, Math.min(1, (state.grow - birth[index]) / SPAN));
    const open = t * t * (3 - 2 * t);
    const sx = from < 0 ? baseX : x1[from];
    const sy = from < 0 ? baseY : y1[from];
    const wind = Math.sin(now * 1.25 + phase[index] + level * 0.8) * SWAY * level * level * 0.0045;
    const heading = angle[index] + wind;
    grown[index] = open;
    x0[index] = sx;
    y0[index] = sy;
    x1[index] = sx + Math.cos(heading) * length[index] * reach * open;
    y1[index] = sy + Math.sin(heading) * length[index] * reach * open;
  }

  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, baseY + 2);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, baseY + 2);
  ctx.fillStyle = PALETTE.star;
  for (let index = 0; index < STARS; index++) {
    ctx.globalAlpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now * starSpeed[index] + starPhase[index]));
    ctx.fillRect(starX[index] * width, starY[index] * height, 1.5 * unit, 1.5 * unit);
  }

  // Bark, one stroke per level so the line width steps down the generations.
  ctx.strokeStyle = PALETTE.bark;
  ctx.lineCap = 'round';
  for (let level = 0; level <= DEPTH; level++) {
    ctx.lineWidth = WIDTHS[level] * unit;
    ctx.beginPath();
    for (let index = 0; index < count; index++) {
      if (depth[index] !== DEPTH - level || grown[index] <= 0) continue;
      ctx.moveTo(x0[index], y0[index]);
      ctx.lineTo(x1[index], y1[index]);
    }
    ctx.stroke();
  }

  // Leaves: batched by colour and opacity so a thousand of them cost a couple of dozen fills.
  if (state.leaf > 0.01 && state.fall < 1) {
    bucketCount.fill(0);
    for (let index = 0; index < count; index++) {
      const leaf = leafOf[index];
      if (leaf < 0 || grown[index] < 0.98) continue;
      const pop = Math.min(1, state.leaf * 1.7 - leafDelay[leaf]);
      const alpha = pop * (1 - state.fall);
      if (alpha < 0.1) continue;
      const group = leafColor[leaf] * 6 + Math.min(5, Math.round(alpha * 5.99));
      bucketList[group * MAX_LEAVES + bucketCount[group]++] = index;
    }
    for (let group = 0; group < GROUPS; group++) {
      const total = bucketCount[group];
      if (!total) continue;
      ctx.fillStyle = leafStyles[group];
      ctx.beginPath();
      for (let item = 0; item < total; item++) {
        const index = bucketList[group * MAX_LEAVES + item];
        const leaf = leafOf[index];
        const r = leafR[leaf] * unit * (0.4 + 0.6 * Math.min(1, state.leaf * 1.7 - leafDelay[leaf]));
        const lx = x1[index] + leafX[leaf] * unit + Math.sin(now * 1.7 + phase[index]) * 34 * unit * state.fall;
        const ly = y1[index] + leafY[leaf] * unit + state.fall * state.fall * 300 * unit * leafSpeed[leaf];
        ctx.moveTo(lx + r, ly);
        ctx.arc(lx, ly, r, 0, TAU);
      }
      ctx.fill();
    }
  }

  // Ground and fireflies.
  ctx.fillStyle = PALETTE.ground;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 6 * unit);
  ctx.quadraticCurveTo(width * 0.5, baseY - 14 * unit, width, baseY + 6 * unit);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  ctx.fillStyle = PALETTE.fly;
  for (let index = 0; index < FLIES; index++) {
    const fx = flyX[index] * width + Math.sin(now * 0.37 + flyPhase[index]) * 46 * unit;
    const fy = flyY[index] * height + Math.cos(now * 0.29 + flyPhase[index] * 1.7) * 30 * unit;
    const pulse = 0.5 + 0.5 * Math.sin(now * 2.1 + flyPhase[index] * 3);
    ctx.globalAlpha = pulse * pulse * pulse * 0.22;
    ctx.beginPath();
    ctx.arc(fx, fy, 5 * unit, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.35 + pulse * 0.65;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.5 * unit, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const level = Math.max(0, Math.min(DEPTH, Math.ceil((state.grow / (1 - SPAN)) * DEPTH)));
  if (level !== shownLevel) {
    shownLevel = level;
    levelOut.textContent = `${String(level).padStart(2, '0')} / 0${DEPTH}`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
