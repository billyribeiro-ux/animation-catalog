/**
 * Collatz coral tree.
 *
 * Builds the tree of Collatz orbits: node n's parent is n/2 when n is even, (n-1)/3 when n is
 * odd and n ≡ 4 (mod 6). The tree is laid out by an in-order walk (leaves spread left to
 * right, parents centered over children) and grows frond by frond as a function of time,
 * then sways gently and fades before replanting.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N_MAX = 1800; // every integer below this climbs back to 1
const GROW_SECONDS = 4.6; // seconds to grow the whole frond
const HOLD_SECONDS = 1.7; // seconds of gentle sway once fully grown
const FADE_SECONDS = 0.55; // seconds of fade before replanting
const WARMUP = 1.15; // seconds of growth already done on first paint
const Y_GAP = 15; // maximum vertical px per Collatz step; compressed to fit the hero
const TRUNK_WIDTH = 3.4; // stroke width at the trunk
const TIP_WIDTH = 0.65; // stroke width at the tips
// ---------------------------------------------------------------------------------------------

// Build children lists and depths from the root. Node m's children are the numbers whose
// Collatz successor is m: 2m always, and (m-1)/3 when m ≡ 4 (mod 6) and that child is > 1.
const children = Array.from({ length: N_MAX + 1 }, () => []);
for (let m = 1; m <= N_MAX; m++) {
  if (m * 2 <= N_MAX) children[m].push(m * 2);
  if (m % 6 === 4) {
    const c = (m - 1) / 3;
    if (c >= 3) children[m].push(c);
  }
}
const depth = new Int16Array(N_MAX + 1).fill(-1);
depth[1] = 0;
{
  const queue = [1];
  for (let head = 0; head < queue.length; head++) {
    const m = queue[head];
    for (const c of children[m]) {
      if (depth[c] === -1) {
        depth[c] = depth[m] + 1;
        queue.push(c);
      }
    }
  }
}
const MAX_DEPTH = Math.max(...depth.slice(1));

// In-order layout: leaves spread by visit order, internal nodes sit over their children.
const xPos = new Float32Array(N_MAX + 1);
{
  let leafIndex = 0;
  const walk = (m) => {
    const kids = children[m];
    if (kids.length === 0) {
      xPos[m] = leafIndex++;
      return;
    }
    let sum = 0;
    for (const c of kids) {
      walk(c);
      sum += xPos[c];
    }
    xPos[m] = sum / kids.length;
  };
  walk(1);
}
const LEAF_COUNT = (() => {
  let n = 0;
  for (let m = 1; m <= N_MAX; m++) if (children[m].length === 0 && depth[m] >= 0) n++;
  return n;
})();

// Pre-order index gives each branch its birth moment during growth.
const birth = new Float32Array(N_MAX + 1);
{
  let order = 0;
  const walk = (m) => {
    birth[m] = order++ / (N_MAX + 1);
    for (const c of children[m]) walk(c);
  };
  walk(1);
}

// Deterministic per-node jitter so fronds look organic but stay stable across frames.
const jitter = new Float32Array(N_MAX + 1);
{
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let m = 1; m <= N_MAX; m++) jitter[m] = rnd() - 0.5;
}

// Depth-bucketed stroke styles: one stroke() call per bucket keeps the software compositor fast.
const BUCKETS = 24;
const bucketStyles = [];
for (let b = 0; b < BUCKETS; b++) {
  const t = b / (BUCKETS - 1);
  const hue = 18 - t * 6;
  const sat = 72 - t * 26;
  const light = 38 + t * 42;
  bucketStyles.push({
    stroke: `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${light.toFixed(0)}%)`,
    width: TRUNK_WIDTH + (TIP_WIDTH - TRUNK_WIDTH) * t,
  });
}
const bucketOf = (m) => Math.min(BUCKETS - 1, Math.floor((depth[m] / MAX_DEPTH) * BUCKETS));

// Pre-bucket edges (parent, child) by depth so each frame strokes one path per bucket.
// Orbits that leave the N_MAX range before returning to 1 are disconnected from the root
// (their depth stays -1) and are skipped.
const bucketEdges = Array.from({ length: BUCKETS }, () => []);
for (let m = 1; m <= N_MAX; m++) {
  if (depth[m] < 0) continue;
  const b = bucketOf(m);
  for (const c of children[m]) bucketEdges[b].push([m, c]);
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let originX = 0;
let originY = 0;
let xScale = 1;
let yGap = 3;
let vignette = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = width >= 900;
  originX = wide ? width * 0.66 : width * 0.52;
  originY = height * (wide ? 0.84 : 0.88);
  const maxSpread = wide ? width * 0.6 : width * 0.92;
  xScale = maxSpread / (LEAF_COUNT + 2);
  yGap = Math.min(Y_GAP, (originY - height * 0.08) / (MAX_DEPTH + 1));
  vignette = ctx.createRadialGradient(originX, originY, 0, originX, originY, Math.max(width, height) * 0.85);
  vignette.addColorStop(0, 'rgba(28, 48, 60, 0.32)');
  vignette.addColorStop(1, 'rgba(12, 17, 24, 0)');
}

// Node position with organic jitter and a late-sway offset.
function nodePos(m, sway) {
  const droop = (depth[m] / MAX_DEPTH) ** 1.6;
  return [
    originX + (xPos[m] - LEAF_COUNT / 2) * xScale + jitter[m] * xScale * 2.6 + sway * droop,
    originY - depth[m] * yGap,
  ];
}

const CYCLE = GROW_SECONDS + HOLD_SECONDS + FADE_SECONDS;

function render(now) {
  const t = now % CYCLE;
  const grow = Math.min(1, t / GROW_SECONDS);
  const swayClock = Math.max(0, t - GROW_SECONDS);
  const sway = Math.sin(swayClock * 1.4) * 9 + Math.sin(now * 0.9) * 2.2;
  const alpha = t > GROW_SECONDS + HOLD_SECONDS
    ? Math.max(0, 1 - (t - GROW_SECONDS - HOLD_SECONDS) / FADE_SECONDS)
    : 1;

  ctx.fillStyle = '#0c1118';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  // One batched path per depth bucket.
  const tips = [];
  for (let b = 0; b < BUCKETS; b++) {
    const style = bucketStyles[b];
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.width;
    let used = false;
    for (const edge of bucketEdges[b]) {
      const m = edge[0];
      const c = edge[1];
      const local = grow - birth[c] * 0.92;
      const cp = Math.max(0, Math.min(1, local / 0.08));
      if (cp <= 0) continue;
      const [px, py] = nodePos(m, sway * 0.4);
      const [qx, qy] = nodePos(c, sway * (0.4 + 0.6 * cp));
      const ex = px + (qx - px) * cp;
      const ey = py + (qy - py) * cp;
      const mx = (px + qx) / 2 + (jitter[c] * xScale * 3.4 + xScale * 0.4);
      const my = (py + qy) / 2;
      const cmx = px + (mx - px) * cp;
      const cmy = py + (my - py) * cp;
      if (!used) {
        ctx.beginPath();
        used = true;
      }
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(cmx, cmy, ex, ey);
      if (cp < 1) tips.push([ex, ey, style.stroke]);
    }
    if (used) ctx.stroke();
  }

  // Bright tips at the growing frontier.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, color] of tips) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Root pebble.
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffcf9e';
  ctx.beginPath();
  ctx.arc(originX, originY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
