/**
 * City road growth. Arterial roads strike out from a founding plaza, curving
 * with noise, branching into side streets that stop when they meet the network.
 * Roads grow segment by segment on a clock, cars appear on finished roads and
 * drive them forever, and a survey card counts the kilometres. Pure canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_T = 5.2;          // seconds of growth before the network is complete
const STEP_DT = 0.05;       // sim seconds per growth round
const MARGIN = 46;          // px the network keeps from the canvas edge
const MIN_GAP = 15;         // px between roads before a tip stops
const STEP_LEN = [17, 13.5, 11];      // px per round, by road level
const JITTER = [0.24, 0.34, 0.44];    // rad of direction noise, by level
const MAX_STEPS = [90, 30, 9];        // length limit, by level
const BRANCH_P = [0.17, 0.12, 0];     // branch chance per round, by level
const ROAD_W = [9, 5.4, 3];           // road width, by level
const CAR_SPEED = 42;       // px/s of a car
const SEED = 9;
const PAPER = '#ece4cf';
const INK = '#2e2a22';
const CASING = 'rgba(94, 86, 70, 0.6)';
const ROAD = '#faf6ea';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let chains = [];
let cars = [];
let hub = { x: 0, y: 0 };
let texture = null;
let junctions = 0;
let kmShown = -1;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCity() {
  const rand = mulberry32(SEED);
  chains = [];
  cars = [];
  junctions = 0;
  const hash = new Map();
  const B = 44;
  const addHash = (x, y, chain, idx) => {
    const key = Math.floor(x / B) + ',' + Math.floor(y / B);
    const arr = hash.get(key);
    if (arr) arr.push({ x, y, chain, idx });
    else hash.set(key, [{ x, y, chain, idx }]);
  };
  const crowded = (x, y, chain, parent, parentLen) => {
    const bx = Math.floor(x / B);
    const by = Math.floor(y / B);
    for (let gx = bx - 1; gx <= bx + 1; gx++) {
      for (let gy = by - 1; gy <= by + 1; gy++) {
        const arr = hash.get(gx + ',' + gy);
        if (!arr) continue;
        for (const p of arr) {
          // a road may close a loop onto itself; it only stops at OTHER roads,
          // and a fresh branch ignores the junction it grew out of
          if (p.chain === chain) continue;
          if (parent && p.chain === parent && p.idx >= parentLen - 2) continue;
          const dx = p.x - x;
          const dy = p.y - y;
          if (dx * dx + dy * dy < MIN_GAP * MIN_GAP) return true;
        }
      }
    }
    return false;
  };

  hub = { x: width * (0.4 + rand() * 0.2), y: height * (0.4 + rand() * 0.2) };
  const baseA = rand() * Math.PI * 2;
  let tips = [];
  for (let d = 0; d < 4; d++) {
    const dir = baseA + (d * Math.PI) / 2 + (rand() - 0.5) * 0.6;
    const chain = { pts: [hub.x, hub.y], birth: [0], level: 1, cum: [0], totalLen: 0 };
    chains.push(chain);
    tips.push({ x: hub.x, y: hub.y, dir, level: 1, chain, parent: null, steps: 0 });
  }

  let simT = 0;
  let guard = 0;
  while (tips.length && simT < MAX_T && guard++ < 6000) {
    simT += STEP_DT;
    const next = [];
    for (const tip of tips) {
      tip.dir += (rand() - 0.5) * JITTER[tip.level - 1];
      tip.steps += 1;
      if (tip.steps > MAX_STEPS[tip.level - 1]) continue;
      const nx = tip.x + Math.cos(tip.dir) * STEP_LEN[tip.level - 1];
      const ny = tip.y + Math.sin(tip.dir) * STEP_LEN[tip.level - 1];
      if (nx < MARGIN || nx > width - MARGIN || ny < MARGIN || ny > height - MARGIN) continue;
      if (crowded(nx, ny, tip.chain, tip.parent, tip.parent ? tip.parent.pts.length / 2 : 0)) continue;
      if (tip.level < 3 && rand() < BRANCH_P[tip.level - 1]) {
        const nd = tip.dir + (rand() < 0.5 ? 1 : -1) * (1.15 + rand() * 0.5);
        const chain = { pts: [nx, ny], birth: [simT], level: tip.level + 1, cum: [0], totalLen: 0 };
        chains.push(chain);
        junctions += 1;
        next.push({ x: nx, y: ny, dir: nd, level: tip.level + 1, chain, parent: tip.chain, steps: 0 });
      }
      tip.chain.pts.push(nx, ny);
      tip.chain.birth.push(simT);
      addHash(nx, ny, tip.chain, tip.chain.pts.length / 2 - 1);
      tip.x = nx;
      tip.y = ny;
      next.push(tip);
    }
    tips = next;
  }

  for (const chain of chains) {
    let d = 0;
    for (let i = 1; i < chain.pts.length / 2; i++) {
      d += Math.hypot(chain.pts[i * 2] - chain.pts[i * 2 - 2], chain.pts[i * 2 + 1] - chain.pts[i * 2 + 1]);
      chain.cum.push(d);
    }
    chain.totalLen = d;
    chain.revIdx = 1;
    const n = Math.floor(d / 170);
    for (let k = 0; k < n; k++) {
      cars.push({
        chain,
        offset: rand() * d,
        dir: rand() < 0.5 ? 1 : -1,
        speed: CAR_SPEED * (0.75 + rand() * 0.6),
        bus: rand() < 0.1,
      });
    }
  }
}

function buildTexture() {
  const rand = mulberry32(SEED * 3 + 1);
  texture = document.createElement('canvas');
  texture.width = Math.max(2, Math.round(width));
  texture.height = Math.max(2, Math.round(height));
  const g = texture.getContext('2d');
  g.fillStyle = PAPER;
  g.fillRect(0, 0, texture.width, texture.height);
  // grain
  for (let k = 0; k < 1100; k++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(46, 42, 34, 0.045)' : 'rgba(255, 252, 240, 0.5)';
    g.fillRect(rand() * texture.width, rand() * texture.height, 1.6, 1.6);
  }
  // a river crossing the top-right corner
  g.strokeStyle = '#c9d6c6';
  g.lineWidth = 42;
  g.lineCap = 'round';
  g.beginPath();
  for (let x = width * 0.52; x <= width + 60; x += 36) {
    const y = height * 0.03 + (x - width * 0.52) * 0.34 + Math.sin(x * 0.01) * 16;
    if (x === width * 0.52) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = 'rgba(122, 144, 134, 0.5)';
  g.lineWidth = 1.5;
  g.stroke();
  // parks
  for (let p = 0; p < 2; p++) {
    const cx = width * (0.14 + rand() * 0.72);
    const cy = height * (0.16 + rand() * 0.68);
    if (Math.hypot(cx - hub.x, cy - hub.y) < 190) continue;
    const r = 54 + rand() * 62;
    g.beginPath();
    for (let a = 0; a <= 14; a++) {
      const ang = (a / 14) * Math.PI * 2;
      const rr = r * (0.72 + rand() * 0.45);
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr * 0.8;
      if (a === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#dbe2c4';
    g.fill();
    g.strokeStyle = 'rgba(122, 132, 86, 0.45)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  // compass
  const cx = width - 92;
  const cy = 96;
  g.strokeStyle = 'rgba(46, 42, 34, 0.5)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(cx, cy, 26, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx, cy + 16);
  g.lineTo(cx, cy - 16);
  g.moveTo(cx - 5, cy - 10);
  g.lineTo(cx, cy - 18);
  g.lineTo(cx + 5, cy - 10);
  g.stroke();
  g.fillStyle = 'rgba(46, 42, 34, 0.75)';
  g.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  g.textAlign = 'center';
  g.fillText('N', cx, cy - 32);
  // scale bar
  g.textAlign = 'left';
  const sx = 40;
  const sy = height - 46;
  g.strokeStyle = 'rgba(46, 42, 34, 0.6)';
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(sx + 120, sy);
  g.moveTo(sx, sy - 5);
  g.lineTo(sx, sy + 5);
  g.moveTo(sx + 120, sy - 5);
  g.lineTo(sx + 120, sy + 5);
  g.stroke();
  g.fillStyle = 'rgba(46, 42, 34, 0.75)';
  g.fillText('500 m', sx + 44, sy - 9);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildCity();
  buildTexture();
}

function revealPath(chain, t) {
  const n = chain.pts.length / 2;
  if (chain.birth[0] > t) {
    chain.revLen = 0;
    return false;
  }
  while (chain.revIdx < n && chain.birth[chain.revIdx] <= t) chain.revIdx += 1;
  const r = Math.min(chain.revIdx, n);
  ctx.beginPath();
  ctx.moveTo(chain.pts[0], chain.pts[1]);
  for (let i = 1; i < r; i++) ctx.lineTo(chain.pts[i * 2], chain.pts[i * 2 + 1]);
  let len = chain.cum[r - 1];
  if (r < n) {
    const f = Math.max(0, Math.min(1, (t - chain.birth[r - 1]) / 0.25));
    ctx.lineTo(
      chain.pts[r * 2 - 2] + (chain.pts[r * 2] - chain.pts[r * 2 - 2]) * f,
      chain.pts[r * 2 - 1] + (chain.pts[r * 2 + 1] - chain.pts[r * 2 - 1]) * f
    );
    len += (chain.cum[r] - chain.cum[r - 1]) * f;
  }
  chain.revLen = len;
  return true;
}

function pointAt(chain, s) {
  let lo = 1;
  let hi = chain.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (chain.cum[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  const i = lo;
  const f = (s - chain.cum[i - 1]) / (chain.cum[i] - chain.cum[i - 1] || 1);
  return {
    x: chain.pts[i * 2 - 2] + (chain.pts[i * 2] - chain.pts[i * 2 - 2]) * f,
    y: chain.pts[i * 2 + 1] - (chain.pts[i * 2 + 1] - chain.pts[i * 2 - 1]) * (1 - f),
    ang: Math.atan2(chain.pts[i * 2 + 1] - chain.pts[i * 2 - 1], chain.pts[i * 2] - chain.pts[i * 2 - 2]),
  };
}

function render(t) {
  ctx.drawImage(texture, 0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let km = 0;
  for (const chain of chains) {
    if (!revealPath(chain, t)) continue;
    ctx.strokeStyle = CASING;
    ctx.lineWidth = ROAD_W[chain.level - 1] + 2.6;
    ctx.stroke();
  }
  for (const chain of chains) {
    if (!revealPath(chain, t)) continue;
    km += chain.revLen;
    ctx.strokeStyle = ROAD;
    ctx.lineWidth = ROAD_W[chain.level - 1];
    ctx.stroke();
  }

  // founding plaza
  ctx.strokeStyle = 'rgba(46, 42, 34, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ROAD;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(46, 42, 34, 0.7)';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 3, 0, Math.PI * 2);
  ctx.fill();
  if (t < 1.3) {
    const f = t / 1.3;
    ctx.globalAlpha = 1 - f;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 22 + f * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // traffic
  let moving = 0;
  for (const car of cars) {
    const ch = car.chain;
    if (ch.birth[ch.birth.length - 1] + 0.35 > t) continue;
    moving += 1;
    const L = ch.totalLen;
    const s = (((car.offset + t * car.speed * car.dir) % L) + L) % L;
    const p = pointAt(ch, s);
    ctx.fillStyle = car.bus ? '#a4392a' : '#33393f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, car.bus ? 2.7 : 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const kmRounded = Math.round(km / 10) / 100;
  if (kmRounded !== kmShown) {
    kmShown = kmRounded;
    const el = document.querySelector('[data-km]');
    if (el) el.textContent = kmRounded.toFixed(2) + ' km';
    const elJ = document.querySelector('[data-junctions]');
    if (elJ) elJ.textContent = String(junctions);
    const elC = document.querySelector('[data-cars]');
    if (elC) elC.textContent = String(moving);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
