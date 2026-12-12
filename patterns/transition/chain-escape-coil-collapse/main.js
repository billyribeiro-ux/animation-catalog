/**
 * Chain escape transition. Four heavy chains drape over the outgoing page-card. On click
 * they cinch into four locked wraps while a countdown chip runs 3-2-1, then every link
 * releases and cascades into a heap on the stage floor while the incoming page is revealed
 * unbound. Every state is a pure function of t, seconds since the click (t = 0 is the
 * draped page the gate captures before the press).
 */

// --- Tunables ---------------------------------------------------------------------------------
const CINCH_T = 0.5;     // seconds from drape to locked wrap
const COUNT_AT = [0.55, 0.85, 1.05]; // clock times of the three count ticks
const FALL_AT = 1.28;    // seconds after the click when the first link lets go
const FALL_GAP = 0.06;   // extra release delay per wrap
const FALL_STAG = 0.005; // extra release delay per link in a wrap
const FLIGHT_T = 0.34;   // seconds a link spends in the air
const LAND_T = 1.9;      // everything of the pass has settled
const RUNS = 4;          // chains, and wraps around the card
const LINKS = 18;        // links per chain
const WRAP_Y = [0.24, 0.41, 0.58, 0.75]; // wrap heights, as a share of the card
const LINK_LEN = 25;
const LINK_W = 11;
const SAMPLES = 18;      // points sampled along a chain run
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-chains]');
const ctx = canvas.getContext('2d');
const cardEl = document.querySelector('[data-card]');
const floorEl = document.querySelector('[data-floor]');
const chipEl = document.querySelector('[data-chip]');
const faceB = document.querySelector('[data-faceB]');
const panelA = document.querySelector('[data-panelA]');
const panelB = document.querySelector('[data-panelB]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let vw = 1;
let vh = 1;
let card = { x: 0, y: 0, w: 1, h: 1 };
let floorY = 0;
const heap = { slots: [] };

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
const easeIO = (u) => {
  const x = clamp01(u);
  return x < 0.5 ? 2 * x * x : 1 - ((2 * x - 2) ** 2) / 2;
};

function measure() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = cardEl.getBoundingClientRect();
  card = { x: r.left, y: r.top, w: r.width, h: r.height };
  floorY = floorEl.getBoundingClientRect().top;
  buildHeap();
}

function buildHeap() {
  seed = 11;
  const rows = [20, 17, 14, 11, 7, 3];
  const cx = card.x + card.w * 0.5;
  const slots = [];
  for (let r = 0; r < rows.length; r++) {
    const y = floorY - 6 - LINK_W * 0.8 * r;
    const half = (rows[r] - 1) / 2;
    for (let k = 0; k < rows[r]; k++) {
      slots.push({
        x: cx + (k - half) * (LINK_LEN * 0.94) + (rnd() - 0.5) * 8,
        y: y - rnd() * 5,
        rot: (rnd() - 0.5) * 1.1,
      });
    }
  }
  heap.slots = slots;
}

function drapePts(i) {
  const xf = [0.16, 0.38, 0.62, 0.84][i];
  const hang = [0.56, 0.84, 0.38, 0.68][i] * card.h;
  const pts = [];
  for (let k = 0; k < SAMPLES; k++) {
    const s = k / (SAMPLES - 1);
    const over = Math.min(1, s / 0.2);
    const fall = Math.max(0, (s - 0.2) / 0.8);
    pts.push([
      card.x + card.w * xf + (s > 0.2 ? Math.sin((s - 0.2) * 8 + i * 2.1) * 7 : 0),
      card.y - 42 * (1 - over) + hang * fall,
    ]);
  }
  return pts;
}

function wrapPts(i) {
  const y = card.y + card.h * WRAP_Y[i];
  const pts = [];
  for (let k = 0; k < SAMPLES; k++) {
    const s = k / (SAMPLES - 1);
    pts.push([card.x - 16 + (card.w + 32) * s, y + Math.sin(s * Math.PI) * 3]);
  }
  return pts;
}

const cinch = (t, i) => easeIO((t - (0.05 + i * 0.045)) / 0.38);

function runPts(t, i) {
  const a = drapePts(i);
  const b = wrapPts(i);
  const e = smooth(cinch(t, i));
  const pts = [];
  for (let k = 0; k < SAMPLES; k++) pts.push([lerp(a[k][0], b[k][0], e), lerp(a[k][1], b[k][1], e)]);
  if (e > 0.98 && t < FALL_AT + i * FALL_GAP) {
    for (let k = 0; k < SAMPLES; k++) {
      pts[k][0] += Math.sin(t * 42 + k * 1.3 + i) * 0.7;
      pts[k][1] += Math.cos(t * 37 + k * 1.7 + i) * 0.7;
    }
  }
  return pts;
}

function along(pts, s) {
  const n = pts.length - 1;
  const f = clamp01(s) * n;
  const k = Math.min(n - 1, Math.floor(f));
  const u = f - k;
  return [
    lerp(pts[k][0], pts[k + 1][0], u),
    lerp(pts[k][1], pts[k + 1][1], u),
    Math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0]),
  ];
}

const rel = (r, i) => FALL_AT + r * FALL_GAP + i * FALL_STAG;

function linkState(t, r, i, pts, slot) {
  const s = 0.06 + 0.88 * (i / (LINKS - 1));
  const [px, py, ang] = along(pts, s);
  const base = ang + (i % 2) * Math.PI / 2;
  const rt = rel(r, i);
  if (t <= rt) return { x: px, y: py, rot: base };
  const u = smooth((t - rt) / FLIGHT_T);
  const peak = 46 + ((r * 5 + i * 3) % 5) * 13;
  const spin = ((r + i) % 2 ? 1 : -1) * (3.5 + (i % 3));
  return {
    x: lerp(px, slot.x, u),
    y: lerp(py, slot.y, u) - Math.sin(u * Math.PI) * peak,
    rot: lerp(base + spin * u, slot.rot, clamp01((u - 0.75) / 0.25)),
  };
}

function drawLink(x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.roundRect(-LINK_LEN / 2, -LINK_W / 2, LINK_LEN, LINK_W, LINK_W / 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#241a0e';
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#8d7a5c';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-LINK_LEN / 2 + 3, -LINK_W / 2 + 1.6, LINK_LEN - 6, 2, 1);
  ctx.fillStyle = 'rgba(242, 222, 184, 0.8)';
  ctx.fill();
  ctx.restore();
}

function drawBuckle(t) {
  const e = smooth(cinch(t, 1));
  if (e < 0.9) return;
  const [bx, by] = along(runPts(Math.min(t, 1.28), 1), 0.5);
  let a = 1;
  let rot = 0;
  if (t > 1.28) {
    const u = clamp01((t - 1.28) / 0.17);
    a = 1 - u;
    rot = u * 0.6;
  }
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(bx, by);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.roundRect(-17, -12, 34, 24, 5);
  ctx.fillStyle = '#33261a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c9a56a';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-6, -4, 12, 8, 3);
  ctx.strokeStyle = '#e6c98e';
  ctx.stroke();
  ctx.restore();
}

function chipFor(t) {
  if (t < 0.1) return 'DRAPED';
  if (t < COUNT_AT[0]) return 'LOCKING';
  if (t < COUNT_AT[1]) return '3';
  if (t < COUNT_AT[2]) return '2';
  if (t < FALL_AT) return '1';
  if (t < LAND_T) return 'FALLING';
  return 'UNBOUND';
}

let lastChip = '';

function draw(t) {
  ctx.clearRect(0, 0, vw, vh);
  for (let r = 0; r < RUNS; r++) {
    const pts = runPts(t, r);
    for (let i = 0; i < LINKS; i++) {
      const st = linkState(t, r, i, pts, heap.slots[r * LINKS + i]);
      drawLink(st.x, st.y, st.rot);
    }
  }
  drawBuckle(t);
  const txt = chipFor(t);
  if (txt !== lastChip) {
    chipEl.textContent = txt;
    lastChip = txt;
  }
  faceB.style.opacity = smooth((t - 1.5) / 0.35).toFixed(3);
  const aOp = 1 - smooth((t - 1.52) / 0.26);
  panelA.style.opacity = aOp.toFixed(3);
  panelA.style.visibility = aOp < 0.02 ? 'hidden' : 'visible';
  const bOp = smooth((t - 1.64) / 0.26);
  panelB.style.opacity = bOp.toFixed(3);
  panelB.style.visibility = bOp < 0.02 ? 'hidden' : 'visible';
}

let clickAt = null;

function frame() {
  const raw = clickAt ? (performance.now() - clickAt) / 1000 : 0;
  draw(raw > 2.5 ? 2.5 : Math.max(0, raw));
  requestAnimationFrame(frame);
}

document.querySelector('[data-run]').addEventListener('click', () => {
  clickAt = performance.now();
});
document.querySelector('[data-reset]').addEventListener('click', () => {
  clickAt = null;
});
window.addEventListener('resize', measure);

measure();
requestAnimationFrame(frame);
