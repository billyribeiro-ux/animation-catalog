/**
 * Ink splat stamp. Each click presses an organic blot onto the paper: a blob whose lobed
 * outline is a sum of sine harmonics, a darker core, and a scatter of droplets. Over about
 * a second the splat bleeds — it swells, the lobes feather outward, droplets creep away and
 * pop in one after another — then settles for good. Splats persist and accumulate. The
 * frame loop runs only while a fresh splat is still bleeding.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_POINTS = 44; // vertices sampled around the blot
const BASE_MIN = 34; // smallest blot radius, px
const BASE_MAX = 62; // largest blot radius, px
const HARMONIC_AMP = 0.14; // max lobe depth as a share of the radius
const BLEED_RATE = 2.3; // how fast the blot drinks into the paper, per second
const FEATHER = 0.55; // extra lobe depth gained while bleeding
const SETTLE_TIME = 3.2; // seconds after the last stamp before the loop sleeps
const DROPS_MIN = 5;
const DROPS_MAX = 9;
const INKS = [
  { c: '32, 23, 36', a: 0.86 }, // ink-black violet
  { c: '40, 28, 16', a: 0.85 }, // iron-gall brown
  { c: '20, 29, 48', a: 0.84 }, // blue-black
];
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('[data-page]');
const canvas = document.querySelector('[data-paper]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

function makeHarmonics(rand) {
  const set = [];
  for (let i = 0; i < 3; i++) {
    set.push({
      n: 3 + i * 2 + ((rand() * 2) | 0),
      a: HARMONIC_AMP * (0.5 + rand()),
      p: rand() * Math.PI * 2,
    });
  }
  return set;
}

function makeDrops(rand) {
  const count = DROPS_MIN + ((rand() * (DROPS_MAX - DROPS_MIN + 1)) | 0);
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({
      ang: rand() * Math.PI * 2,
      dist: 1.15 + rand() * 0.62,
      r: 1.6 + rand() * 4.6,
      at: 0.06 + i * 0.07,
      streak: rand() < 0.3,
    });
  }
  return drops;
}

function make(x, y, unit, aged, seed = Math.random() * 2147483647) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return {
    fx: x,
    fy: y,
    unit,
    base: (BASE_MIN + rand() * (BASE_MAX - BASE_MIN)) * unit,
    main: makeHarmonics(rand),
    core: makeHarmonics(rand),
    drops: makeDrops(rand),
    ink: INKS[(rand() * INKS.length) | 0],
    born: performance.now(),
    aged,
  };
}

let width = 1;
let height = 1;
let splats = [];
let rafId = 0;
let lastStamp = 0;

function resize() {
  width = Math.max(1, page.clientWidth);
  height = Math.max(1, page.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function blobPath(cx, cy, base, harmonics, feather) {
  const pts = [];
  for (let k = 0; k < BLOB_POINTS; k++) {
    const th = (k / BLOB_POINTS) * Math.PI * 2;
    let r = base;
    for (const h of harmonics) r += base * h.a * feather * Math.sin(h.n * th + h.p);
    pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
  }
  ctx.beginPath();
  let mx = (pts[BLOB_POINTS - 1][0] + pts[0][0]) / 2;
  let my = (pts[BLOB_POINTS - 1][1] + pts[0][1]) / 2;
  ctx.moveTo(mx, my);
  for (let k = 0; k < BLOB_POINTS; k++) {
    const p = pts[k];
    const n = pts[(k + 1) % BLOB_POINTS];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  ctx.closePath();
}

function render(now) {
  ctx.clearRect(0, 0, width, height);
  for (const sp of splats) {
    const cx = sp.fx * width;
    const cy = sp.fy * height;
    const age = sp.aged ? 10 : Math.min(10, (now - sp.born) / 1000);
    const bleed = 1 - Math.exp(-age * BLEED_RATE);
    const scale = 0.88 + 0.12 * bleed;
    const feather = 0.78 + FEATHER * bleed;
    const dim = sp.aged ? 0.52 : 1;

    ctx.fillStyle = `rgba(${sp.ink.c}, ${(sp.ink.a * (0.78 + 0.22 * bleed) * dim).toFixed(3)})`;
    blobPath(cx, cy, sp.base * scale, sp.main, feather);
    ctx.fill();

    ctx.fillStyle = `rgba(${sp.ink.c}, ${(sp.ink.a * 0.88 * dim).toFixed(3)})`;
    blobPath(cx, cy, sp.base * 0.52 * scale, sp.core, feather * 0.8);
    ctx.fill();

    ctx.fillStyle = `rgba(${sp.ink.c}, ${(sp.ink.a * dim).toFixed(3)})`;
    for (const d of sp.drops) {
      const da = (age - d.at * 0.5) / 0.16;
      if (da <= 0) continue;
      const grow = da >= 1 ? 1 : easeOutBack(Math.min(1, da));
      const dist = sp.base * d.dist * scale * (1 + 0.07 * bleed);
      const rr = d.r * sp.unit * grow;
      if (rr <= 0.05) continue;
      ctx.save();
      ctx.translate(cx + Math.cos(d.ang) * dist, cy + Math.sin(d.ang) * dist);
      ctx.rotate(d.ang);
      ctx.beginPath();
      if (d.streak) ctx.ellipse(0, 0, rr * 2.5, rr * 0.8, 0, 0, Math.PI * 2);
      else ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function wake() {
  lastStamp = performance.now();
  if (!rafId) rafId = requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  if (now - lastStamp < SETTLE_TIME * 1000) {
    rafId = requestAnimationFrame(frame);
  } else {
    rafId = 0;
  }
}

page.addEventListener('pointerdown', (event) => {
  const box = page.getBoundingClientRect();
  splats.push(
    make(
      (event.clientX - box.left) / Math.max(1, box.width),
      (event.clientY - box.top) / Math.max(1, box.height),
      Math.max(0.7, Math.min(1.3, Math.min(box.width / 1280, box.height / 720))),
      false
    )
  );
  wake();
});

window.addEventListener('resize', () => {
  resize();
  render(performance.now());
});

resize();
// An aged stamp already on the sheet keeps the first view composed.
splats.push(make(0.78, 0.3, 1, true, 424242));
render(performance.now());
