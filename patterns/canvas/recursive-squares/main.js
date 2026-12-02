/**
 * Recursive subdivision. One square is visited like a quadtree: a cell either rests as a leaf or
 * splits into four, and a single slow wave decides how deep the splitting has reached. While a
 * cell divides, its cross grows out from the centre and four child squares swell to fill the
 * quarters, so cells keep dividing as the wave climbs and merge back as it falls. The tree is
 * walked once per drawing style so each style is a single fill or stroke.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 5; // deepest level of subdivision: 4 to the power of DEPTH leaves when fully divided
const PERIOD = 9; // seconds for the wave to climb to full depth and withdraw again
const START = 0.9; // seconds of the cycle already elapsed on the first frame
const WAVE = 0.55; // share of a level a cell spends dividing: smaller snaps, larger lingers
const ACCENTS = ['#e8452c', '#1f4fd8', '#f2b134']; // vermilion, cobalt, mustard
const POINTER_REACH = 0.42; // share of the frame within which the pointer pushes the division deeper
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const square = document.querySelector('.square');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const hash = (n) => {
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

// Drawing styles, each collected into one path.
const LINE = 0; // cell outlines and dividing crosses
const GROW = 1; // child squares still swelling, in three alpha steps
const PAINT = 4; // solid shapes, one style per accent
const INK = PAINT + ACCENTS.length;
const STYLES = INK + 1;

let size = 0;
let dpr = 1;
let reach = 0;
let wave = 0;
let pointerX = 0;
let pointerY = 0;
let pointer = false;

function leaf(x, y, cell, level, key, style) {
  if (style === LINE) {
    ctx.rect(x, y, cell, cell);
    return;
  }
  const roll = hash(key * 3 + 11);
  const colour = (hash(key * 5 + 1) * ACCENTS.length) | 0;
  const inset = cell * 0.2;
  const mid = x + cell / 2;
  const centre = y + cell / 2;
  if (roll < 0.14) {
    if (style === PAINT + colour) ctx.rect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);
  } else if (roll < 0.28) {
    if (style === PAINT + colour) {
      ctx.moveTo(mid + cell * 0.31, centre);
      ctx.arc(mid, centre, cell * 0.31, 0, Math.PI * 2);
    }
  } else if (roll < 0.4) {
    // A quarter disc reaching into one corner of the cell.
    const corner = (hash(key * 9 + 5) * 4) | 0;
    if (style === PAINT + colour) {
      ctx.moveTo(mid, centre);
      ctx.arc(mid, centre, cell * 0.46, (corner * Math.PI) / 2, (corner * Math.PI) / 2 + Math.PI / 2);
      ctx.closePath();
    }
  } else if (roll < 0.5 && style === INK) {
    const dot = cell * 0.14;
    ctx.rect(mid - dot / 2, centre - dot / 2, dot, dot);
  }
}

function visit(x, y, cell, level, key, style) {
  const mid = x + cell / 2;
  const centre = y + cell / 2;
  // Each cell has its own bias, so cells of one level do not all split on the same beat.
  const bias = hash(key) * (1 - WAVE);
  const near = pointer ? Math.max(0, 1 - Math.hypot(mid - pointerX, centre - pointerY) / reach) * 0.9 : 0;
  const split = Math.min(1, Math.max(0, (wave - level - bias + near) / WAVE));
  if (split <= 0) {
    leaf(x, y, cell, level, key, style);
    return;
  }
  const half = cell / 2;
  if (style === LINE) {
    const arm = half * (1 - (1 - split) ** 3);
    ctx.moveTo(mid - arm, centre);
    ctx.lineTo(mid + arm, centre);
    ctx.moveTo(mid, centre - arm);
    ctx.lineTo(mid, centre + arm);
  }
  if (split < 1) {
    if (style === GROW + Math.min(2, (split * 3) | 0)) {
      const child = half * split;
      for (let quarter = 0; quarter < 4; quarter++) {
        const qx = x + (quarter & 1) * half + half / 2;
        const qy = y + (quarter >> 1) * half + half / 2;
        ctx.rect(qx - child / 2, qy - child / 2, child, child);
      }
    }
    return;
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    visit(x + (quarter & 1) * half, y + (quarter >> 1) * half, half, level + 1, key * 4 + quarter + 1, style);
  }
}

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  size = Math.max(2, Math.round(square.clientWidth * dpr));
  canvas.width = size;
  canvas.height = size;
  reach = POINTER_REACH * size;
}

function frameTick(now) {
  wave = DEPTH * (0.5 - 0.5 * Math.cos((((now / 1000) + START) / PERIOD) * Math.PI * 2));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.lineWidth = Math.max(1, 1.3 * dpr);
  ctx.strokeStyle = '#141414';
  ctx.fillStyle = '#141414';
  for (let style = 0; style < STYLES; style++) {
    ctx.beginPath();
    visit(0, 0, size, 0, 1, style);
    if (style === LINE) {
      ctx.globalAlpha = 1;
      ctx.stroke();
    } else if (style < PAINT) {
      ctx.globalAlpha = 0.25 + (style - GROW) * 0.3;
      ctx.stroke();
    } else {
      ctx.globalAlpha = 1;
      ctx.fillStyle = style === INK ? '#141414' : ACCENTS[style - PAINT];
      ctx.fill();
    }
  }
  requestAnimationFrame(frameTick);
}

canvas.addEventListener('pointermove', (event) => {
  const box = canvas.getBoundingClientRect();
  pointerX = ((event.clientX - box.left) / box.width) * size;
  pointerY = ((event.clientY - box.top) / box.height) * size;
  pointer = true;
});
canvas.addEventListener('pointerleave', () => {
  pointer = false;
});

layout();
new ResizeObserver(layout).observe(square);
requestAnimationFrame(frameTick);
