/**
 * Hourglass sand flip. The upper bulb drains through a funnelled surface while grains fall
 * as a stream and pile in the lower bulb on a heightfield with a repose-angle relax, forming
 * a realistic cone. Clicking the glass turns it 180 degrees with an ease and a settling
 * wobble; at the halfway point the pile and the surface swap places, exactly as the sand
 * would. When the top bulb runs dry the glass turns itself over, so the page never freezes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAIN = 15; // seconds for a full upper bulb to empty
const START_FILL = 0.85; // fill fraction of the upper bulb on load
const FLIP_DUR = 2.2; // seconds for the 180-degree turn
const GRAVITY = 1500; // px/s^2 for falling grains, in 720p units
const GRAIN_RATE = 110; // grains spawned per second while draining
const REPOSE = 0.62; // sand repose slope: height drop per px sideways
const COLS = 110; // heightfield resolution across the bulb
const AUTO_FLIP_DELAY = 1.4; // seconds after emptying before the glass turns itself
// ---------------------------------------------------------------------------------------------

const PROFILE_POW = 1.4; // bulb wall curvature
const PLATE = 16; // wooden plate thickness, 720p units

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const fillEl = document.querySelector('[data-fill]');
const turnsEl = document.querySelector('[data-turns]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let cy = 0;
let halfH = 0;
let maxHalf = 0;
let waistHalf = 0;
let plateT = 0;
let colW = 0;
let capArea = 1;
let spotlight = null;
let sandGrad = null;
let topPlateGrad = null;
let bottomPlateGrad = null;

const pile = new Float32Array(COLS); // sand height above the floor, per column
const grains = [];
let topFill = START_FILL; // 0 = empty at the waist, 1 = full to the plate
let flipping = false;
let flipAt = 0;
let flipAngle = 0;
let passedHalf = false;
let emptyAt = -1;
let spawnAcc = 0;
let turns = 0;
let lastFillShown = -1;

const halfWidth = (dy) => waistHalf + (maxHalf - waistHalf) * Math.pow(Math.min(1, dy / halfH), PROFILE_POW);

const colX = (i) => cx - maxHalf + (i + 0.5) * colW;
const floorY = (i) => {
  const dx = Math.abs(colX(i) - cx) - waistHalf;
  if (dx <= 0) return cy;
  const t = Math.pow(Math.min(1, dx / (maxHalf - waistHalf)), 1 / PROFILE_POW);
  return cy + t * (halfH - plateT);
};

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  cx = width * 0.62;
  cy = height * 0.5;
  halfH = 175 * unit;
  maxHalf = 95 * unit;
  waistHalf = 12 * unit;
  plateT = PLATE * unit;
  colW = (2 * maxHalf) / COLS;
  capArea = 0;
  for (let dy = plateT; dy < halfH; dy += 2 * unit) capArea += 2 * halfWidth(dy) * 2 * unit;
  sandGrad = ctx.createLinearGradient(0, cy - halfH, 0, cy + halfH);
  sandGrad.addColorStop(0, '#ecd0a0');
  sandGrad.addColorStop(0.5, '#dfba80');
  sandGrad.addColorStop(1, '#c9a163');
  topPlateGrad = ctx.createLinearGradient(0, cy - halfH - plateT - 2 * unit, 0, cy - halfH - 2 * unit);
  topPlateGrad.addColorStop(0, '#5a452c');
  topPlateGrad.addColorStop(1, '#2e2213');
  bottomPlateGrad = ctx.createLinearGradient(0, cy + halfH + 2 * unit, 0, cy + halfH + plateT + 2 * unit);
  bottomPlateGrad.addColorStop(0, '#4a331f');
  bottomPlateGrad.addColorStop(1, '#2e2213');
  spotlight = sprite(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(190, 200, 220, 0.16)');
    g.addColorStop(1, 'rgba(190, 200, 220, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

const pileArea = () => {
  let a = 0;
  for (let i = 0; i < COLS; i++) a += pile[i] * colW;
  return a;
};

// Rebuild the pile as the cone left by an upper bulb filled to `fill`.
function seedCone(fill) {
  const peak = fill * (halfH - plateT - 8 * unit) * 0.92;
  for (let i = 0; i < COLS; i++) {
    const q = Math.abs(colX(i) - cx) / maxHalf;
    pile[i] = Math.max(0, peak * Math.pow(Math.max(0, 1 - q * q), 1.15));
  }
  relax(6);
}

function relax(iterations) {
  const slope = REPOSE * colW;
  for (let it = 0; it < iterations; it++) {
    for (let i = 1; i < COLS - 1; i++) {
      const cap = floorY(i) - cy - 2 * unit;
      if (pile[i] > cap) pile[i] = Math.max(0, cap);
      const dl = pile[i] - pile[i - 1];
      if (dl > slope) {
        const m = (dl - slope) / 2;
        pile[i] -= m;
        pile[i - 1] += m;
      }
      const dr = pile[i] - pile[i + 1];
      if (dr > slope) {
        const m = (dr - slope) / 2;
        pile[i] -= m;
        pile[i + 1] += m;
      }
    }
  }
}

function startFlip(t) {
  if (flipping) return;
  flipping = true;
  flipAt = t;
  passedHalf = false;
  grains.length = 0;
}

function update(t, dt) {
  if (flipping) {
    const p = Math.min(1, (t - flipAt) / FLIP_DUR);
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const wobble = p > 0.82 ? Math.sin((p - 0.82) * 28) * (1 - p) * 0.5 : 0;
    flipAngle = ease * Math.PI + wobble;
    if (!passedHalf && p >= 0.5) {
      passedHalf = true;
      // the bottom pile becomes the hanging funnel in the new upper bulb;
      // the drained top sand becomes the fresh cone below
      const newTop = Math.min(0.98, pileArea() / capArea);
      const coneFill = Math.max(0.12, topFill);
      seedCone(coneFill * 0.85);
      topFill = Math.max(0.05, newTop);
      emptyAt = -1;
      turns++;
      turnsEl.textContent = String(turns);
    }
    if (p >= 1) {
      flipping = false;
      flipAngle = 0;
    }
    return;
  }

  flipAngle = 0;
  if (topFill > 0.05) {
    topFill = Math.max(0.05, topFill - dt / DRAIN);
    // falling grains
    spawnAcc += dt * GRAIN_RATE;
    while (spawnAcc >= 1 && grains.length < 220) {
      spawnAcc -= 1;
      const c = Math.round(COLS / 2 + (Math.random() - 0.5) * 4);
      grains.push({ x: cx + (Math.random() - 0.5) * 3 * unit, y: cy + 3 * unit, vy: 40 * unit, c });
    }
    for (const g of grains) {
      g.vy += GRAVITY * unit * dt;
      g.y += g.vy * dt;
    }
    for (let i = grains.length - 1; i >= 0; i--) {
      const g = grains[i];
      const surf = floorY(g.c) - pile[g.c];
      if (g.y >= surf) {
        pile[g.c] += 1.15 * unit;
        grains.splice(i, 1);
      }
    }
    relax(2);
  } else {
    if (emptyAt < 0) emptyAt = t;
    else if (t - emptyAt >= AUTO_FLIP_DELAY) startFlip(t);
  }
}

function interiorPath() {
  const yTop = cy - halfH + plateT;
  const yBot = cy + halfH - plateT;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth(cy - yTop), yTop);
  for (let y = yTop; y <= cy; y += 4 * unit) ctx.lineTo(cx - halfWidth(cy - y), y);
  for (let y = cy; y <= yBot; y += 4 * unit) ctx.lineTo(cx - halfWidth(y - cy), y);
  ctx.lineTo(cx + halfWidth(yBot - cy), yBot);
  for (let y = yBot; y >= cy; y -= 4 * unit) ctx.lineTo(cx + halfWidth(y - cy), y);
  for (let y = cy; y >= yTop; y -= 4 * unit) ctx.lineTo(cx + halfWidth(cy - y), y);
  ctx.closePath();
}

function drawGlass() {
  const u = unit;
  interiorPath();
  ctx.fillStyle = 'rgba(200, 215, 235, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(215, 228, 245, 0.38)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  // longitudinal reflections
  ctx.strokeStyle = 'rgba(235, 242, 250, 0.12)';
  ctx.lineWidth = 3.4 * u;
  ctx.beginPath();
  ctx.moveTo(cx - maxHalf * 0.52, cy - halfH * 0.62);
  ctx.quadraticCurveTo(cx - maxHalf * 0.78, cy - halfH * 0.18, cx - waistHalf - 6 * u, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + maxHalf * 0.5, cy + halfH * 0.6);
  ctx.quadraticCurveTo(cx + maxHalf * 0.72, cy + halfH * 0.2, cx + waistHalf + 6 * u, cy + 2 * u);
  ctx.stroke();
}

function drawSand() {
  const u = unit;
  ctx.save();
  interiorPath();
  ctx.clip();
  ctx.fillStyle = sandGrad;
  // upper bulb: a funnelled surface descending toward the waist
  if (topFill > 0.005) {
    const levelY = cy - halfH + plateT + (cy - (cy - halfH + plateT)) * (1 - topFill);
    const dipAmp = 18 * u * (0.25 + 0.75 * (1 - topFill));
    ctx.beginPath();
    const left = cx - maxHalf;
    const right = cx + maxHalf;
    ctx.moveTo(left, cy);
    for (let x = left; x <= right; x += 3 * u) {
      const dy = levelY + dipAmp * Math.exp(-(((x - cx) / (maxHalf * 0.34)) ** 2));
      ctx.lineTo(x, Math.min(dy, cy));
    }
    ctx.lineTo(right, cy);
    ctx.closePath();
    ctx.fill();
  }
  // lower bulb: the pile surface from the heightfield
  ctx.beginPath();
  ctx.moveTo(colX(0) - colW / 2, cy + halfH);
  for (let i = 0; i < COLS; i++) ctx.lineTo(colX(i), floorY(i) - pile[i]);
  ctx.lineTo(colX(COLS - 1) + colW / 2, cy + halfH);
  ctx.closePath();
  ctx.fill();
  // darker strata near the floor of the pile
  ctx.fillStyle = 'rgba(120, 84, 40, 0.25)';
  ctx.beginPath();
  ctx.moveTo(colX(0) - colW / 2, cy + halfH);
  for (let i = 0; i < COLS; i++) ctx.lineTo(colX(i), floorY(i) - pile[i] * 0.45);
  ctx.lineTo(colX(COLS - 1) + colW / 2, cy + halfH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStream() {
  if (flipping || topFill <= 0.05) return;
  const surf = floorY(COLS >> 1) - pile[COLS >> 1];
  if (surf > cy + 4 * unit) {
    ctx.fillStyle = 'rgba(227, 188, 128, 0.85)';
    ctx.fillRect(cx - 1.5 * unit, cy + 2 * unit, 3 * unit, surf - cy - 2 * unit);
  }
  ctx.fillStyle = '#ecd0a0';
  for (const g of grains) ctx.fillRect(g.x - 1.2 * unit, g.y - 1.2 * unit, 2.4 * unit, 2.4 * unit);
}

function drawFrame() {
  const u = unit;
  const w = maxHalf * 2.3;
  // top and bottom plates
  for (const side of [-1, 1]) {
    const py = side < 0 ? cy - halfH - plateT - 2 * u : cy + halfH + 2 * u;
    ctx.fillStyle = side < 0 ? topPlateGrad : bottomPlateGrad;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, py, w, plateT, 4 * u);
    ctx.fill();
  }
  // side posts
  ctx.fillStyle = '#41311d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(cx + side * (maxHalf * 1.08) - 5 * u, cy - halfH - plateT + 2 * u, 10 * u, 2 * (halfH + plateT) - 4 * u, 3 * u);
    ctx.fill();
  }
  // brass finials
  ctx.fillStyle = '#a9854a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx, cy + side * (halfH + plateT + 2 * u), 6 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render(t) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#171b21';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.8;
  ctx.drawImage(spotlight, cx - 300 * unit, cy - 300 * unit, 600 * unit, 600 * unit);
  ctx.globalAlpha = 1;

  // floor shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + halfH + plateT + 26 * unit, maxHalf * 1.6, 16 * unit, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flipAngle);
  ctx.translate(-cx, -cy);
  drawSand();
  drawStream();
  drawGlass();
  drawFrame();
  ctx.restore();

  const shown = Math.round(topFill * 100);
  if (shown !== lastFillShown) {
    lastFillShown = shown;
    fillEl.textContent = shown + '%';
  }
}

let last = -1;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, last < 0 ? 0.016 : t - last);
  last = t;
  update(t, dt);
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
seedCone(START_FILL * 0.55);
hero.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startFlip(performance.now() / 1000);
});
requestAnimationFrame(frame);
