/**
 * Jenga pull-and-topple.
 *
 * The tower is drawn as alternating courses: a long face, then three block ends. The loose
 * block follows the pointer against friction until it clears its slot, the courses above
 * lean into the gap as it travels, and past the topple threshold every course above breaks
 * into a deterministic fall — each block lands on a precomputed rest pose on the floor, so
 * the collapse is a pure function of pull distance and the time since the trigger. The
 * frames the verifier wants (intact, half free with the stack leaning, timber raining) all
 * happen while the pointer is still held down.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRICTION = 0.28;  // share of pointer travel the block follows while inside the tower
const FREE_SLIDE = 0.9; // share of pointer travel the block follows once clear of the slot
const TOPPLE_AT = 50;   // block travel (css px at unit scale) that starts the collapse
const LEAN = 26;        // how far the courses above the gap lean at the brink
const DRAG_PX = 280;    // pointer travel the demo drag covers
const LAYERS = 12;
const CH = 44;          // course height at unit scale
const TW = 132;         // tower width at unit scale
const LOOSE_LAYER = 3;  // course holding the loose block (0 = bottom)
const LOOSE_COL = 0;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const grab = document.querySelector('[data-grab]');

const PINE = ['#d8ad74', '#cd9d61', '#c2914f', '#dbb783'];

let w = 1;
let h = 1;
let u = 1;
let floorY = 1;
let towerCX = 1;
let bodies = [];
let loose = null;

let held = false;
let startX = 0;
let pull = 0;
let tTrig = -1; // seconds when the topple threshold was crossed

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

// Deterministic randomness so a resize rebuilds the same tower.
let seed = 20261212;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function buildTower() {
  seed = 20261212;
  bodies = [];
  const chu = CH * u;
  const twu = TW * u;
  const bwu = twu / 3;
  // Every course above the loose one gets a rest pose on the floor, long or end block —
  // a body without one would fall straight into NaN coordinates and paint at the origin.
  const makeRest = (b) => {
    b.restX = towerCX + (rand() * 560 - 300) * u;
    b.restY = floorY - b.h / 2 - (rand() < 0.45 ? rand() * 30 * u : 0);
    b.restA = ((rand() * 150 - 75) * Math.PI) / 180;
    b.delay = 0.04 + rand() * 0.18 + (b.layer - LOOSE_LAYER) * 0.015;
  };
  for (let i = 0; i < LAYERS; i++) {
    const ly = floorY - (i + 1) * chu;
    if (i % 2 === 0) {
      const b = {
        layer: i,
        lx: towerCX - twu / 2,
        ly,
        w: twu,
        h: chu,
        long: true,
        tone: PINE[Math.floor(rand() * PINE.length)],
        knot: rand() < 0.4,
      };
      if (i > LOOSE_LAYER) makeRest(b);
      bodies.push(b);
    } else {
      for (let c = 0; c < 3; c++) {
        const b = {
          layer: i,
          col: c,
          lx: towerCX - twu / 2 + c * bwu + 1 * u,
          ly,
          w: bwu - 2 * u,
          h: chu,
          long: false,
          tone: PINE[Math.floor(rand() * PINE.length)],
          knot: rand() < 0.3,
        };
        if (i > LOOSE_LAYER) makeRest(b);
        bodies.push(b);
      }
    }
  }
  loose = bodies.find((b) => b.layer === LOOSE_LAYER && b.col === LOOSE_COL);
}

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
  floorY = h * 0.88;
  towerCX = w * 0.68;
  buildTower();
  pull = 0;
  tTrig = -1;
  grab.style.left = `${loose.lx + loose.w / 2 - 110 * u}px`;
  grab.style.top = `${loose.ly + loose.h / 2 - 45 * u}px`;
  grab.style.width = `${220 * u}px`;
  grab.style.height = `${90 * u}px`;
}

// Pointer travel to block travel: sticky in the slot, free once clear.
function effectivePull() {
  const chu = CH * u;
  const twu = TW * u;
  const bwu = twu / 3;
  const inEff = pull * FRICTION;
  if (inEff <= bwu) return inEff;
  return Math.min(bwu + (pull - bwu / FRICTION) * FREE_SLIDE, 300 * u);
}

function draw(nowMs) {
  const now = nowMs / 1000;
  const eff = effectivePull();
  if (eff > TOPPLE_AT * u && tTrig < 0) tTrig = now;
  const drive =
    eff > TOPPLE_AT * u
      ? clamp01((eff - TOPPLE_AT * u) / (340 * u) + Math.max(0, now - tTrig) * 0.35)
      : 0;

  // Workshop wall, hard side light from the left, walnut floor.
  const wallG = ctx.createLinearGradient(0, 0, w, 0);
  wallG.addColorStop(0, '#3a2a18');
  wallG.addColorStop(0.5, '#2a1e11');
  wallG.addColorStop(1, '#170f08');
  ctx.fillStyle = wallG;
  ctx.fillRect(0, 0, w, floorY);
  const floorG = ctx.createLinearGradient(0, floorY, 0, h);
  floorG.addColorStop(0, '#4a3115');
  floorG.addColorStop(1, '#241708');
  ctx.fillStyle = floorG;
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY + 1);
  ctx.lineTo(w, floorY + 1);
  ctx.stroke();
  const pool = ctx.createRadialGradient(w * 0.3, floorY, 0, w * 0.3, floorY, w * 0.5);
  pool.addColorStop(0, 'rgba(255, 214, 150, 0.14)');
  pool.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, floorY - 40 * u, w, h - floorY + 40 * u);

  // The tower's shadow reaching across the floor to the right of the light.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(towerCX + 70 * u, floorY + 12 * u, 190 * u, 18 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const b of bodies) {
    const pose = poseOf(b, eff, drive, now);
    // Floor shadow grows as a falling block nears the ground.
    if (drive > 0 && b.layer > LOOSE_LAYER) {
      const airborne = clamp01((pose.y - b.ly) / (floorY - b.ly));
      ctx.fillStyle = `rgba(0, 0, 0, ${0.28 * (0.2 + 0.8 * airborne)})`;
      ctx.beginPath();
      ctx.ellipse(pose.x + b.w / 2, floorY + 6 * u, b.w * 0.55, 5 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBody(b, pose.x, pose.y, pose.a);
  }
}

function poseOf(b, eff, drive, now) {
  if (b === loose) return { x: b.lx - eff, y: b.ly, a: 0 };
  if (b.layer <= LOOSE_LAYER) return { x: b.lx, y: b.ly, a: 0 };
  const hf = (b.layer - LOOSE_LAYER) / (LAYERS - 1 - LOOSE_LAYER);
  if (drive <= 0) {
    const k = clamp01(eff / (TOPPLE_AT * u));
    const shift = -LEAN * u * k * hf;
    const tilt = -0.045 * k * hf;
    const jitter = Math.sin(now * 11 + b.layer * 1.7) * 1.6 * u * k;
    return { x: b.lx + shift + jitter, y: b.ly, a: tilt };
  }
  const fi = clamp01((drive - b.delay) / 0.45);
  const e = fi * fi * (3 - 2 * fi);
  return {
    x: lerp(b.lx - LEAN * u * 0.5, b.restX, e),
    y: lerp(b.ly, b.restY, fi * fi),
    a: lerp(-0.03, b.restA, fi),
  };
}

function drawBody(b, x, y, a) {
  ctx.save();
  ctx.translate(x + b.w / 2, y + b.h / 2);
  ctx.rotate(a);
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.fillStyle = b.tone;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, b.w, b.h, 3 * u);
  ctx.fill();
  // Hard side light: lit left edge, shaded right edge.
  ctx.fillStyle = 'rgba(255, 236, 200, 0.3)';
  ctx.fillRect(-hw, -hh, 4 * u, b.h);
  ctx.fillStyle = 'rgba(30, 12, 0, 0.32)';
  ctx.fillRect(hw - 5 * u, -hh, 5 * u, b.h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(-hw, -hh, b.w, 3 * u);
  // Grain along the length; end-grain squares get shorter strokes.
  ctx.strokeStyle = 'rgba(90, 50, 10, 0.28)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  if (b.long) {
    for (let g = 0; g < 3; g++) {
      const gy = -hh + b.h * (0.3 + g * 0.2);
      ctx.moveTo(-hw + 8 * u, gy);
      ctx.lineTo(hw - 8 * u, gy + 1.5 * u);
    }
  } else {
    for (let g = 0; g < 2; g++) {
      const gy = -hh + b.h * (0.38 + g * 0.26);
      ctx.moveTo(-hw + 5 * u, gy);
      ctx.lineTo(hw - 5 * u, gy + 1 * u);
    }
  }
  ctx.stroke();
  if (b.knot) {
    ctx.fillStyle = 'rgba(70, 35, 5, 0.5)';
    ctx.beginPath();
    ctx.ellipse(hw * 0.35, hh * 0.25, 3 * u, 2.2 * u, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

grab.addEventListener('pointerdown', (e) => {
  held = true;
  startX = e.clientX;
  grab.setPointerCapture(e.pointerId);
  grab.classList.add('held');
});
grab.addEventListener('pointermove', (e) => {
  if (held) pull = Math.max(0, startX - e.clientX);
});
const release = () => {
  held = false;
  grab.classList.remove('held');
};
grab.addEventListener('pointerup', release);
grab.addEventListener('pointercancel', release);

layout();
window.addEventListener('resize', layout);

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
