/**
 * Domino trail. The pointer lays standing dominoes along its path; a topple wave cascades
 * along the line — forward from the first planted domino and backward from the freshest —
 * and crossing back over a standing domino tips it directly. Pure canvas 2D: each domino is
 * a pseudo-3D card hinging over on the floor plane, with an ember spark where it tips.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 22;        // px of pointer travel between planted dominoes
const GROW_TIME = 0.3;     // seconds a planted domino takes to stand up
const FALL_TIME = 0.46;    // seconds one domino takes to fall flat
const CHAIN_DELAY = 0.06;  // seconds between one domino tipping and its neighbour
const IGNITE_DELAY = 1.15; // seconds before the seeded arc ignites on load
const RESUME_DELAY = 1.0;  // seconds a fresh domino waits before re-igniting a dead wave
const PROX_RADIUS = 46;    // px: crossing distance that tips a standing domino
const PROX_ARM_TIME = 0.8; // seconds a freshly planted domino is immune to the pointer
const MAX_DOMINOES = 240;  // oldest dominoes are recycled past this count
const CARD_W = 10;         // domino face width, px
const CARD_H = 26;         // domino face height, px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const laidEl = document.querySelector('[data-laid]');
const standingEl = document.querySelector('[data-standing]');
const fallenEl = document.querySelector('[data-fallen]');
const waveEl = document.querySelector('[data-wave]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function resize() {
  W = stage.clientWidth || 2;
  H = stage.clientHeight || 2;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const dominoes = [];
const sparks = [];
let tail = null;
let laid = 0;
let lastTipTime = -10;

function plant(x, y, dir, born, autoIgnite) {
  const d = {
    x, y, dir, born,
    state: 'grow',
    tipAt: 0,
    tipTime: 0,
    tipNextAt: 0,
    fallDir: dir,
    armed: born + PROX_ARM_TIME,
    prev: tail,
    next: null,
  };
  if (tail) tail.next = d;
  dominoes.push(d);
  tail = d;
  laid++;
  if (dominoes.length > MAX_DOMINOES) dominoes.shift();
  if (autoIgnite && born - lastTipTime > 1.1) d.tipAt = born + RESUME_DELAY;
  return d;
}

// A seeded S-curve run across the floor so the page opens on a standing line that
// ignites by itself and keeps the wave alive before the pointer arrives.
function seedArc() {
  const t0 = performance.now() / 1000;
  const p0 = [W * 0.13, H * 0.8];
  const p1 = [W * 0.36, H * 0.26];
  const p2 = [W * 0.6, H * 0.88];
  const p3 = [W * 0.87, H * 0.4];
  const steps = 30;
  let prev = p0;
  let first = null;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const a = mt * mt * mt;
    const b = 3 * mt * mt * t;
    const c = 3 * mt * t * t;
    const e = t * t * t;
    const x = a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0];
    const y = a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1];
    const dx = x - prev[0];
    const dy = y - prev[1];
    const d = plant(x, y, Math.atan2(dy, dx), t0 + i * 0.016, false);
    if (!first) first = d;
    prev = [x, y];
  }
  first.tipAt = t0 + IGNITE_DELAY;
}
seedArc();

// --- Pointer ----------------------------------------------------------------------------------
let px = -1;
let py = -1;
let anchorX = 0;
let anchorY = 0;

window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  if (px < 0) {
    px = x;
    py = y;
    anchorX = x;
    anchorY = y;
    return;
  }
  const dx = x - px;
  const dy = y - py;
  const dist = Math.hypot(dx, dy);
  if (dist > 240) {
    // A teleport, not a stroke: resume planting from here.
    px = x;
    py = y;
    anchorX = x;
    anchorY = y;
    return;
  }
  if (dist > 0.001) {
    const ux = dx / dist;
    const uy = dy / dist;
    const dir = Math.atan2(uy, ux);
    const now = performance.now() / 1000;
    while (Math.hypot(x - anchorX, y - anchorY) >= SPACING) {
      const seg = Math.hypot(x - anchorX, y - anchorY);
      const sx = anchorX + ((x - anchorX) / seg) * SPACING;
      const sy = anchorY + ((y - anchorY) / seg) * SPACING;
      plant(sx, sy, dir, now, true);
      anchorX = sx;
      anchorY = sy;
    }
  }
  px = x;
  py = y;
});

// --- Simulation -------------------------------------------------------------------------------
function tip(d, now, dir) {
  if (d.state === 'fall' || d.state === 'down') return;
  d.state = 'fall';
  d.tipTime = now;
  d.fallDir = dir;
  d.tipNextAt = now + CHAIN_DELAY;
  lastTipTime = now;
  if (sparks.length > 60) sparks.shift();
  sparks.push({ x: d.x, y: d.y, t0: now });
}

function update(now) {
  for (let i = 0; i < dominoes.length; i++) {
    const d = dominoes[i];
    if (d.state === 'grow' && now - d.born >= GROW_TIME) d.state = 'stand';
    if (d.state === 'grow' || d.state === 'stand') {
      if (d.tipAt && now >= d.tipAt) {
        d.tipAt = 0;
        tip(d, now, d.dir);
      } else if (px >= 0 && now >= d.armed) {
        const dx = d.x - px;
        const dy = d.y - py;
        if (dx * dx + dy * dy < PROX_RADIUS * PROX_RADIUS) tip(d, now, Math.atan2(dy, dx));
      }
    }
    if (d.state === 'fall') {
      if (now - d.tipTime >= FALL_TIME) {
        d.state = 'down';
      } else if (d.tipNextAt && now >= d.tipNextAt) {
        d.tipNextAt = 0;
        // The wave runs both ways along the chain, skipping anything already down.
        let forward = d.next;
        let back = d.prev;
        let hops = 0;
        while (forward && forward.state !== 'stand' && forward.state !== 'grow' && hops < 6) {
          forward = forward.next;
          hops++;
        }
        if (forward && (forward.state === 'stand' || forward.state === 'grow')) forward.tipAt = now;
        hops = 0;
        while (back && back.state !== 'stand' && back.state !== 'grow' && hops < 6) {
          back = back.prev;
          hops++;
        }
        if (back && (back.state === 'stand' || back.state === 'grow')) back.tipAt = now;
      }
    }
  }
  while (sparks.length && now - sparks[0].t0 > 0.3) sparks.shift();
}

// --- Render -----------------------------------------------------------------------------------
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInCubic = (t) => t * t * t;
const pad3 = (n) => String(Math.max(0, n)).padStart(3, '0');
let shownLaid = -1;
let shownStanding = -1;
let shownFallen = -1;

function render(now) {
  ctx.clearRect(0, 0, W, H);

  // Contact shadows first, so bodies sit on top of them.
  ctx.fillStyle = 'rgba(6, 7, 10, 1)';
  for (const d of dominoes) {
    const grow = d.state === 'grow' ? easeOutCubic(Math.min(1, (now - d.born) / GROW_TIME)) : 1;
    if (grow <= 0.05) continue;
    let phi = Math.PI / 2;
    if (d.state === 'fall') phi = (Math.PI / 2) * (1 - easeInCubic(Math.min(1, (now - d.tipTime) / FALL_TIME)));
    else if (d.state === 'down') phi = 0;
    const reach = Math.cos(phi) * 0.92 * CARD_H * grow;
    const dirx = Math.cos(d.fallDir);
    const diry = Math.sin(d.fallDir);
    ctx.globalAlpha = 0.28 * grow;
    ctx.beginPath();
    ctx.ellipse(d.x + dirx * reach * 0.5, d.y + diry * reach * 0.5 + 2, 6 + reach * 0.42, 3.4, d.fallDir, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cards.
  for (const d of dominoes) {
    const grow = d.state === 'grow' ? easeOutCubic(Math.min(1, (now - d.born) / GROW_TIME)) : 1;
    if (grow <= 0.05) continue;
    let phi = Math.PI / 2;
    if (d.state === 'fall') phi = (Math.PI / 2) * (1 - easeInCubic(Math.min(1, (now - d.tipTime) / FALL_TIME)));
    else if (d.state === 'down') phi = 0;
    const hh = CARD_H * grow;
    const lift = Math.sin(phi);
    const reach = Math.cos(phi) * 0.92;
    const dirx = Math.cos(d.fallDir);
    const diry = Math.sin(d.fallDir);
    const perpx = -diry;
    const perpy = dirx;
    const w2 = (CARD_W / 2) * grow;
    const tx = d.x + dirx * hh * reach;
    const ty = d.y + diry * hh * reach - hh * lift;
    const grad = ctx.createLinearGradient(d.x, d.y, tx, ty);
    grad.addColorStop(0, '#c9c2af');
    grad.addColorStop(0.3, '#efe9da');
    grad.addColorStop(1, '#f8f3e7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(d.x - perpx * w2, d.y - perpy * w2);
    ctx.lineTo(d.x + perpx * w2, d.y + perpy * w2);
    ctx.lineTo(tx + perpx * w2, ty + perpy * w2);
    ctx.lineTo(tx - perpx * w2, ty - perpy * w2);
    ctx.closePath();
    ctx.fill();
    // Ivory top edge of the card.
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.ellipse(tx, ty, w2, w2 * 0.5, d.fallDir, 0, Math.PI * 2);
    ctx.fill();
    // Pips on the face.
    if (grow > 0.6) {
      ctx.fillStyle = '#2a2b31';
      for (const f of [0.34, 0.68]) {
        ctx.beginPath();
        ctx.arc(d.x + (tx - d.x) * f, d.y + (ty - d.y) * f, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Ember sparks where dominoes tip.
  ctx.lineWidth = 1.5;
  for (const s of sparks) {
    const t = (now - s.t0) / 0.3;
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.strokeStyle = '#ff6a2a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3 + t * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Readout.
  let standing = 0;
  let fallen = 0;
  for (const d of dominoes) {
    if (d.state === 'fall' || d.state === 'down') fallen++;
    else standing++;
  }
  if (laid !== shownLaid) {
    laidEl.textContent = pad3(laid);
    shownLaid = laid;
  }
  if (standing !== shownStanding) {
    standingEl.textContent = pad3(standing);
    shownStanding = standing;
  }
  if (fallen !== shownFallen) {
    fallenEl.textContent = pad3(fallen);
    shownFallen = fallen;
  }
  waveEl.style.opacity = String(0.35 + 0.65 * Math.exp(-(now - lastTipTime) * 2.2));
  waveEl.textContent = now - lastTipTime < 0.6 ? 'live' : 'idle';
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  lastFrame = nowMs;
  update(now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
