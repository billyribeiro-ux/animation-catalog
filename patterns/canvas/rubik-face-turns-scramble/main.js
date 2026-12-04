/**
 * A 2D-projected Rubik's cube. Each face turn really rotates the layer's cubies about a cube
 * axis; the scene is projected orthographically and painted back-to-front. After the scramble
 * the move history is inverted and replayed, so the cube solves itself, then loops.
 */
// --- Tunables ---------------------------------------------------------------------------------
const SCRAMBLE_MOVES = 9; // face turns in one scramble
const TURN_T = 0.62; // seconds one 90° turn takes
const TURN_GAP = 0.26; // seconds of rest between turns
const FIRST_AT = 0.15; // seconds before the first turn starts
const SOLVE_GAP = 0.55; // extra pause after the scramble, before solving
const SOLVED_HOLD = 1.5; // pause on the solved cube before the next scramble
const VIEW_X = -0.46; // scene pitch (radians)
const VIEW_Y = 0.66; // scene yaw
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const tapeEl = document.querySelector('[data-tape]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let SCALE = 110;
let CX = 0;
let CY = 0;
function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SCALE = Math.min(W, H) * 0.155;
  CX = W * 0.6;
  CY = H * 0.5;
}
window.addEventListener('resize', layout);
layout();

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const STICKERS = ['#c2452e', '#df7f2e', '#ece7da', '#e2b23c', '#3e7f58', '#38598f'];
const PLASTIC = '#17181d';

const CPTS = [];
for (let x = -1; x <= 1; x += 2) {
  for (let y = -1; y <= 1; y += 2) {
    for (let z = -1; z <= 1; z += 2) CPTS.push([x * 0.5, y * 0.5, z * 0.5]);
  }
}
// four outward-wound corner indices per face
const FACES = [];
for (let f = 0; f < 6; f++) {
  const d = DIRS[f];
  const quad = [];
  for (let c = 0; c < 8; c++) {
    const p = CPTS[c];
    if (p[0] * d[0] + p[1] * d[1] + p[2] * d[2] > 0.4) quad.push(c);
  }
  const u = f < 2 ? 1 : f < 4 ? 0 : 0;
  const v = f < 2 ? 2 : f < 4 ? 2 : 1;
  quad.sort((a, b) => Math.atan2(CPTS[a][v], CPTS[a][u]) - Math.atan2(CPTS[b][v], CPTS[b][u]));
  const a = CPTS[quad[0]], b = CPTS[quad[1]], c = CPTS[quad[2]];
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) quad.reverse();
  FACES.push(quad);
}

const cubies = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const c = [x, y, z];
      const col = new Int8Array(6);
      const nc = new Int8Array(6);
      for (let f = 0; f < 6; f++) {
        const d = DIRS[f];
        col[f] = d[0] * x + d[1] * y + d[2] * z === 1 ? f : -1;
      }
      cubies.push({ c, col, nc });
    }
  }
}

function rotVecInt(v, axis, dir) {
  const [x, y, z] = v;
  if (axis === 0) return [x, -z * dir, y * dir];
  if (axis === 1) return [z * dir, y, -x * dir];
  return [-y * dir, x * dir, z];
}
function dirIndex(v) {
  for (let i = 0; i < 6; i++) {
    const d = DIRS[i];
    if (d[0] === v[0] && d[1] === v[1] && d[2] === v[2]) return i;
  }
  return 0;
}
function commit(t) {
  for (const cubie of cubies) {
    if (cubie.c[t.axis] !== t.layer) continue;
    const p = rotVecInt(cubie.c, t.axis, t.dir);
    cubie.c[0] = p[0]; cubie.c[1] = p[1]; cubie.c[2] = p[2];
    const nc = cubie.nc;
    for (let f = 0; f < 6; f++) nc[dirIndex(rotVecInt(DIRS[f], t.axis, t.dir))] = cubie.col[f];
    cubie.col = nc;
    cubie.nc = new Int8Array(6);
  }
}

function moveName(axis, layer, dir) {
  let letter, cw;
  if (axis === 0) { letter = layer > 0 ? 'R' : layer < 0 ? 'L' : 'M'; cw = layer === 0 ? -1 : layer; }
  else if (axis === 1) { letter = layer > 0 ? 'U' : layer < 0 ? 'D' : 'E'; cw = layer === 0 ? -1 : layer; }
  else { letter = layer > 0 ? 'F' : layer < 0 ? 'B' : 'S'; cw = layer === 0 ? 1 : layer; }
  return dir === cw ? letter : letter + '′';
}

const tapeArr = [];
function tape(name) {
  tapeArr.push(name);
  if (tapeArr.length > 9) tapeArr.shift();
  tapeEl.innerHTML = tapeArr
    .map((n, i) => '<span' + (i === tapeArr.length - 1 ? ' class="on"' : '') + '>' + n + '</span>')
    .join('');
}

function buildScramble() {
  queue = [];
  let prev = null;
  while (queue.length < SCRAMBLE_MOVES) {
    const m = { axis: (Math.random() * 3) | 0, layer: ((Math.random() * 3) | 0) - 1, dir: Math.random() < 0.5 ? -1 : 1 };
    m.name = moveName(m.axis, m.layer, m.dir);
    if (prev && prev.axis === m.axis && prev.layer === m.layer) continue;
    queue.push(m);
    prev = m;
  }
  qi = -1;
  mode = 'scramble';
  phaseEl.textContent = 'scrambling';
}

let queue = [];
let qi = -1;
let mode = 'scramble';
let state = 'run';
let turn = null;
let nextAt = FIRST_AT;
let now = 0;
buildScramble();

const CY0 = Math.cos(VIEW_Y), SY0 = Math.sin(VIEW_Y);
const CX0 = Math.cos(VIEW_X), SX0 = Math.sin(VIEW_X);
const QUADS = new Float64Array(27 * 6 * 4 * 3);
const recs = [];
for (let i = 0; i < 27 * 6; i++) recs.push({ off: i * 12, depth: 0, cubie: 0, face: 0, sticker: -1 });
const order = [];

function draw() {
  // shadow
  ctx.fillStyle = '#f1ede3';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.22;
  ctx.drawImage(shadowSprite, CX - SCALE * 2.3, CY + SCALE * 1.95, SCALE * 4.6, SCALE * 1.15);
  ctx.globalAlpha = 1;

  let count = 0;
  let ang = 0, ca = 1, sa = 0;
  if (turn) {
    const p = Math.min(1, (now - turn.start) / TURN_T);
    const e = p * p * (3 - 2 * p);
    ang = turn.dir * (Math.PI / 2) * e;
    ca = Math.cos(ang);
    sa = Math.sin(ang);
  }
  for (let ci = 0; ci < cubies.length; ci++) {
    const cubie = cubies[ci];
    const inTurn = turn && cubie.c[turn.axis] === turn.layer;
    for (let f = 0; f < 6; f++) {
      // face normal, rotated by the turn then by the view
      let nx = DIRS[f][0], ny = DIRS[f][1], nz = DIRS[f][2];
      if (inTurn) {
        if (turn.axis === 0) { const y2 = ny * ca - nz * sa; nz = ny * sa + nz * ca; ny = y2; }
        else if (turn.axis === 1) { const x2 = nx * ca + nz * sa; nz = -nx * sa + nz * ca; nx = x2; }
        else { const x2 = nx * ca - ny * sa; ny = nx * sa + ny * ca; nx = x2; }
      }
      const vx = nx * CY0 + nz * SY0;
      const vz1 = -nx * SY0 + nz * CY0;
      const vy = ny * CX0 - vz1 * SX0;
      const vz = ny * SX0 + vz1 * CX0;
      if (vz <= 0.02) continue;

      const rec = recs[count];
      rec.depth = 0;
      for (let k = 0; k < 4; k++) {
        const l = CPTS[FACES[f][k]];
        let x = cubie.c[0] + l[0], y = cubie.c[1] + l[1], z = cubie.c[2] + l[2];
        if (inTurn) {
          if (turn.axis === 0) { const y2 = y * ca - z * sa; z = y * sa + z * ca; y = y2; }
          else if (turn.axis === 1) { const x2 = x * ca + z * sa; z = -x * sa + z * ca; x = x2; }
          else { const x2 = x * ca - y * sa; y = x * sa + y * ca; x = x2; }
        }
        const ux = x * CY0 + z * SY0;
        const uz1 = -x * SY0 + z * CY0;
        const uy = y * CX0 - uz1 * SX0;
        const uz = y * SX0 + uz1 * CX0;
        const off = rec.off + k * 3;
        QUADS[off] = CX + ux * SCALE;
        QUADS[off + 1] = CY - uy * SCALE;
        QUADS[off + 2] = uz;
        rec.depth += uz;
      }
      rec.depth *= 0.25;
      rec.cubie = ci;
      rec.face = f;
      rec.sticker = cubie.col[f];
      order[count] = rec;
      count++;
    }
  }
  order.length = count;
  order.sort((a, b) => a.depth - b.depth);

  ctx.lineJoin = 'round';
  for (let i = 0; i < order.length; i++) {
    const rec = order[i];
    const off = rec.off;
    ctx.beginPath();
    ctx.moveTo(QUADS[off], QUADS[off + 1]);
    ctx.lineTo(QUADS[off + 3], QUADS[off + 4]);
    ctx.lineTo(QUADS[off + 6], QUADS[off + 7]);
    ctx.lineTo(QUADS[off + 9], QUADS[off + 10]);
    ctx.closePath();
    ctx.fillStyle = PLASTIC;
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 11, 15, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (rec.sticker >= 0) {
      const mx = (QUADS[off] + QUADS[off + 3] + QUADS[off + 6] + QUADS[off + 9]) / 4;
      const my = (QUADS[off + 1] + QUADS[off + 4] + QUADS[off + 7] + QUADS[off + 10]) / 4;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const px = QUADS[off + k * 3], py = QUADS[off + k * 3 + 1];
        const sx = mx + (px - mx) * 0.84, sy = my + (py - my) * 0.84;
        if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = STICKERS[rec.sticker];
      ctx.fill();
    }
  }
}

// soft shadow sprite, built once
const shadowSprite = document.createElement('canvas');
shadowSprite.width = 256;
shadowSprite.height = 64;
{
  const sc = shadowSprite.getContext('2d');
  const g = sc.createRadialGradient(128, 32, 4, 128, 32, 120);
  g.addColorStop(0, 'rgba(20, 16, 8, 0.55)');
  g.addColorStop(1, 'rgba(20, 16, 8, 0)');
  sc.fillStyle = g;
  sc.save();
  sc.translate(128, 32);
  sc.scale(2, 0.5);
  sc.beginPath();
  sc.arc(0, 0, 120, 0, Math.PI * 2);
  sc.fill();
  sc.restore();
}

function frame(ms) {
  now = ms / 1000;
  if (state === 'run') {
    if (!turn && now >= nextAt) {
      qi++;
      if (qi < queue.length) {
        const m = queue[qi];
        turn = { axis: m.axis, layer: m.layer, dir: m.dir, start: now };
        tape(m.name);
      } else if (mode === 'scramble') {
        mode = 'solve';
        queue = queue.slice().reverse().map((m) => ({ axis: m.axis, layer: m.layer, dir: -m.dir, name: m.name }));
        qi = -1;
        phaseEl.textContent = 'solving';
        nextAt = now + SOLVE_GAP;
      } else {
        state = 'solved';
        phaseEl.textContent = 'solved';
        nextAt = now + SOLVED_HOLD;
      }
    }
    if (turn && now - turn.start >= TURN_T) {
      commit(turn);
      turn = null;
      nextAt = now + TURN_GAP;
    }
  } else if (now >= nextAt) {
    buildScramble();
    state = 'run';
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
