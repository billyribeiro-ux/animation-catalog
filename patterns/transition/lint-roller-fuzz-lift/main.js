/**
 * Lint roller fuzz lift: a click sends a wide adhesive drum rolling up the picture. A
 * hand's breadth ahead of it the old view has already lost its colour and frays into
 * fibres; the fibres stream onto the drum, whose face is a sheet of grey lint with a few
 * of the old colours caught in it; behind the drum the picture underneath comes up clean
 * and saturated. The copy column is never touched by the drum: the old copy clears first
 * and the new copy arrives while the drum is still in the picture.
 * The drum is swept in hard, glides through the upper half of the picture and is flicked
 * off the top: it reaches the middle about 1.15 s after the click, is at a third of the
 * height at 1.95 s and has left by 2.5 s. This page costs the gate about a second to
 * capture while it moves, so its frames land near 1.9 s and 2.6 s: the first finds the
 * drum on the picture with its fringe of fibres, the second the new page at rest.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRUM_VH = 20; // drum height (its diameter), in viewport heights
const START_VH = 112; // drum centre before the pass: below the viewport
const END_VH = -14; // drum centre after the pass: above the viewport, arm included
const START_AT = 0.5; // seconds after the click before the drum starts
const ENTER = 0.65; // seconds the drum takes to sweep in to the middle of the picture
const ENTER_VH = 58; // drum centre at the end of the sweep-in
const GLIDE = 0.8; // seconds the drum then glides, easing off, through the upper half
const GLIDE_VH = 30; // drum centre at the end of the glide
const EXIT = 0.55; // seconds the drum then takes to run off the top
const FRAY_VH = 10; // height of the band ahead of the drum where the old view frays
const FIBRES = 560; // fibres alive in the band
const PULL = 2.4; // near the drum a fibre moves this many times faster than the drum
const TUFTS = 5; // wisps of lint that lift off the leading edge
const TUFT_ALPHA = 0.75; // darkest a wisp gets
const COPY_AT = 0.5; // time after the click when the new copy starts arriving
// ---------------------------------------------------------------------------------------------

const panelOld = document.querySelector('[data-old]');
const panelNew = document.querySelector('[data-new]');
const frayEl = document.querySelector('[data-fray]');
const lint = document.querySelector('[data-lint]');
const rig = document.querySelector('[data-rig]');
const drum = document.querySelector('[data-drum]');
const face = document.querySelector('[data-face]');
const ctx = lint.getContext('2d');

// The colours of the old picture (dune photograph), and the grey of lint.
const PALETTE = [
  [201, 105, 74],
  [226, 168, 120],
  [154, 90, 90],
  [240, 207, 160],
  [93, 65, 71],
];
const LINT = [208, 205, 196];
const TWEEP = [96, 92, 86]; // the darker lint, so fibres also show on the pale sky

// Seeded, so the lint looks the same on every load.
const makeRand = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rand = makeRand(3);
const smooth = (from, to, value) => {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

let vh = window.innerHeight / 100;
let box = panelOld.getBoundingClientRect();
let drumH = (DRUM_VH / 100) * window.innerHeight;
let frayH = (FRAY_VH / 100) * window.innerHeight;
let startPx = (START_VH / 100) * window.innerHeight;
let tile = 1;

// The face of the drum: a sheet of lint drawn once, seamless top to bottom, then scrolled.
const paintFace = () => {
  const w = drum.clientWidth;
  const h = drum.clientHeight;
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h * 2;
  tile = sheet.height;
  const g = sheet.getContext('2d');
  const r = makeRand(11);
  g.fillStyle = '#bdbab1';
  g.fillRect(0, 0, w, tile);
  for (let i = 0; i < 70; i++) {
    const x = r() * w;
    const y = r() * tile;
    const rad = 10 + r() * 34;
    const dark = r() < 0.5;
    for (const oy of [0, -tile, tile]) {
      const grad = g.createRadialGradient(x, y + oy, 0, x, y + oy, rad);
      grad.addColorStop(0, dark ? 'rgba(96, 94, 88, 0.22)' : 'rgba(240, 238, 232, 0.3)');
      grad.addColorStop(1, 'rgba(120, 118, 112, 0)');
      g.fillStyle = grad;
      g.fillRect(x - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  const count = Math.round((w * tile) / 55);
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const caught = r() < 0.09 ? PALETTE[(r() * PALETTE.length) | 0] : null;
    const light = 38 + r() * 52;
    const x = r() * w;
    const y = r() * tile;
    const a = (r() - 0.5) * 1.5;
    const len = 5 + r() * 21;
    const dx = Math.cos(a) * len * 0.5;
    const dy = Math.sin(a) * len * 0.5;
    g.strokeStyle = caught
      ? `rgba(${caught[0]},${caught[1]},${caught[2]},${(0.35 + r() * 0.4).toFixed(2)})`
      : `hsla(42, 6%, ${light.toFixed(0)}%, ${(0.25 + r() * 0.55).toFixed(2)})`;
    g.lineWidth = 0.6 + r() * 1.1;
    for (const oy of [0, -tile, tile]) {
      g.beginPath();
      g.moveTo(x - dx, y + oy - dy);
      g.lineTo(x + dx, y + oy + dy);
      g.stroke();
    }
  }
  face.width = w;
  face.height = h * 3;
  const f = face.getContext('2d');
  f.fillStyle = '#bdbab1';
  f.fillRect(0, 0, w, face.height);
  f.drawImage(sheet, 0, 0);
  f.drawImage(sheet, 0, tile);
};

// Fibres in the band ahead of the drum. Each sits on the page at a distance d above the
// drum's leading edge; the edge comes up to meet it and, close in, it is drawn down.
const fibres = [];
const dress = (f, r) => {
  f.x = box.left + r() * box.width;
  f.len = 8 + r() * 20;
  f.tilt = (r() < 0.5 ? -1 : 1) * (6 + r() * 32);
  f.w = 0.9 + r() * 1.1;
  f.c = PALETTE[(r() * PALETTE.length) | 0];
  f.k = 0.65 + r() * 0.35;
  f.to = r() < 0.45 ? TWEEP : LINT;
};
for (let i = 0; i < FIBRES; i++) {
  const f = {};
  dress(f, rand);
  f.d = rand() * frayH;
  fibres.push(f);
}

// Wisps of lint: small bundles of fibres that come off the leading edge and drift up ahead
// of the drum. Light strands show on the dark hills, dark ones on the pale sky.
const tufts = [];
for (let i = 0; i < TUFTS; i++) tufts.push({ t: 1, max: 0, strands: [] });
let nextTuft = 0;
const spawnTuft = (edge, speed) => {
  const p = tufts.find((item) => item.t >= item.max);
  if (!p) return;
  p.t = 0;
  p.max = 0.7 + rand() * 0.5;
  p.x = box.left + rand() * box.width;
  p.y = edge - 0.3 * vh;
  p.vx = (rand() - 0.5) * 80;
  p.vy = -(0.35 + rand() * 0.5) * speed;
  p.rot = rand() * Math.PI;
  p.spin = (rand() - 0.5) * 2.4;
  p.base = (1.3 + rand() * 1.3) * vh;
  p.strands = [];
  const n = 9 + ((rand() * 5) | 0);
  for (let i = 0; i < n; i++) {
    p.strands.push({ a: rand() * Math.PI, off: rand() * 0.7, j: rand() * 6.283, len: 0.5 + rand() * 0.6, w: 0.8 + rand() * 1.1, light: rand() < 0.65 });
  }
};

let drew = false;
const drawLint = (dt, edge, move) => {
  const { left, top, width, height } = box;
  const bottom = top + height;
  const visible = Math.min(edge, bottom) - top;
  if (visible <= 0) {
    if (drew) {
      ctx.clearRect(0, 0, lint.width, lint.height);
      drew = false;
    }
    return;
  }
  drew = true;
  ctx.clearRect(0, 0, lint.width, lint.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, width, visible);
  ctx.clip();

  // The wisps follow the drum's speed, up to a limit: the sweep-in is faster than a drift.
  const speed = dt > 0 ? Math.min(Math.abs(move) / dt, 60 * vh) : 0;
  ctx.lineCap = 'round';
  for (const f of fibres) {
    if (move < 0) {
      const q = 1 - f.d / frayH;
      f.d += move - PULL * speed * q * q * dt;
      if (f.d <= 0) {
        dress(f, rand);
        f.d = frayH * (0.88 + 0.12 * rand());
      }
    } else {
      f.d += move;
      if (f.d > frayH) {
        dress(f, rand);
        f.d = frayH * 0.1 * rand();
      }
    }
    const q = Math.min(1, Math.max(0, 1 - f.d / frayH));
    const th = ((f.tilt * (1 - q) + 90 * Math.pow(q, 1.3)) * Math.PI) / 180;
    const half = (f.len * (1 + 1.5 * q * q)) / 2;
    const y = edge - f.d;
    const dx = Math.cos(th) * half;
    const dy = Math.sin(th) * half;
    const w = Math.pow(q, 0.7);
    const c = f.c;
    const to = f.to;
    ctx.strokeStyle = `rgba(${Math.round(c[0] + (to[0] - c[0]) * w)},${Math.round(
      c[1] + (to[1] - c[1]) * w
    )},${Math.round(c[2] + (to[2] - c[2]) * w)},${(f.k * (0.55 + 0.45 * q)).toFixed(2)})`;
    ctx.lineWidth = f.w * (1 + 0.4 * q);
    ctx.beginPath();
    ctx.moveTo(f.x - dx, y - dy);
    ctx.lineTo(f.x + dx, y + dy);
    ctx.stroke();
  }

  if (move < 0 && edge > top && edge < bottom) {
    nextTuft -= dt;
    if (nextTuft <= 0) {
      spawnTuft(edge, speed);
      nextTuft = 0.16 + rand() * 0.1;
    }
  }
  for (const p of tufts) {
    if (p.t >= p.max) continue;
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy *= Math.exp(-1.7 * dt);
    p.rot += p.spin * dt;
    const k = p.t / p.max;
    const a = Math.min(1, p.t / 0.12) * (1 - smooth(0.4, 1, k)) * TUFT_ALPHA;
    const size = p.base * (0.8 + 0.6 * k);
    for (const strand of p.strands) {
      const ang = strand.a + p.rot;
      const ox = Math.cos(strand.j) * strand.off * size;
      const oy = Math.sin(strand.j) * strand.off * size;
      const half = strand.len * size;
      ctx.strokeStyle = strand.light ? `rgba(228, 226, 218, ${a.toFixed(3)})` : `rgba(104, 102, 96, ${(a * 0.8).toFixed(3)})`;
      ctx.lineWidth = strand.w;
      ctx.beginPath();
      ctx.moveTo(p.x + ox - Math.cos(ang) * half, p.y + oy - Math.sin(ang) * half);
      ctx.lineTo(p.x + ox + Math.cos(ang) * half, p.y + oy + Math.sin(ang) * half);
      ctx.stroke();
    }
  }
  ctx.restore();
};

// One number (the drum centre, in px) places the drum, splits old view from new at its
// middle, moves the frayed band with its leading edge and scrolls the lint on its face.
const state = { centre: 0 };
const apply = (centre) => {
  rig.style.transform = `translate3d(0, ${centre.toFixed(2)}px, 0)`;
  const { top, height } = box;
  const bottom = top + height;
  panelOld.style.clipPath = `inset(0 0 ${Math.max(0, bottom - centre).toFixed(2)}px 0)`;
  panelNew.style.clipPath = `inset(${Math.max(0, centre - top).toFixed(2)}px 0 0 0)`;
  frayEl.style.setProperty('--e', `${(centre - drumH / 2 - top).toFixed(2)}px`);
  const travelled = startPx - centre;
  face.style.transform = `translate3d(0, ${(-((travelled * 2) % tile)).toFixed(2)}px, 0)`;
};

let prevEdge = 0;
let last = performance.now();
const frame = () => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const edge = state.centre - drumH / 2;
  const move = edge - prevEdge;
  if (move === 0 && !drew) return;
  drawLint(move === 0 ? 0 : dt, edge, move);
  prevEdge = edge;
};

const measure = () => {
  vh = window.innerHeight / 100;
  box = panelOld.getBoundingClientRect();
  drumH = (DRUM_VH / 100) * window.innerHeight;
  frayH = (FRAY_VH / 100) * window.innerHeight;
  startPx = (START_VH / 100) * window.innerHeight;
  lint.width = window.innerWidth;
  lint.height = window.innerHeight;
  paintFace();
  for (const f of fibres) f.x = box.left + rand() * box.width;
};

// 1. The old copy clears its column before the drum reaches the picture.
// 2. The drum rolls up the picture: swept in to its middle, a glide that eases off through
//    the upper half (where the fringe of lifted fibres shows best), then run off the top.
// 3. The new copy arrives while the drum is still on the picture.
const build = () => {
  const tl = gsap.timeline({ paused: true });
  tl.to('.content-a .rise', { y: -22, autoAlpha: 0, duration: 0.3, stagger: 0.04, ease: 'power2.in' }, 0);
  tl.to(
    state,
    { centre: (ENTER_VH / 100) * window.innerHeight, duration: ENTER, ease: 'sine.out', onUpdate: () => apply(state.centre) },
    START_AT
  );
  tl.to(
    state,
    { centre: (GLIDE_VH / 100) * window.innerHeight, duration: GLIDE, ease: 'sine.out', onUpdate: () => apply(state.centre) },
    START_AT + ENTER
  );
  tl.to(
    state,
    { centre: (END_VH / 100) * window.innerHeight, duration: EXIT, ease: 'power2.in', onUpdate: () => apply(state.centre) },
    START_AT + ENTER + GLIDE
  );
  tl.fromTo(
    '.content-b .rise',
    { y: 26, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.09, ease: 'power3.out' },
    COPY_AT
  );
  return tl;
};

measure();
state.centre = startPx;
apply(state.centre);
prevEdge = state.centre - drumH / 2;
let tl = build();
gsap.ticker.add(frame);

// Wire the trigger and the way back (its own class, so the gate always presses the forward one).
let swapped = false;
document.querySelector('.roller-go').addEventListener('click', () => {
  if (swapped) return;
  swapped = true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tl.progress(1);
    return;
  }
  last = performance.now();
  tl.play();
});
document.querySelector('.roller-back').addEventListener('click', () => {
  if (!swapped) return;
  swapped = false;
  last = performance.now();
  tl.timeScale(1.5).reverse();
  // A reversed timeline in GSAP is one with a negative time scale, so it must be paused
  // before the scale is set back to 1, or it would set off forward again on its own.
  tl.eventCallback('onReverseComplete', () => tl.pause(0).timeScale(1));
});
window.addEventListener('resize', () => {
  const running = tl.isActive();
  const reversed = tl.reversed();
  const speed = tl.timeScale();
  const progress = tl.progress();
  measure();
  tl.kill();
  tl = build();
  tl.progress(progress).timeScale(speed);
  apply(state.centre);
  prevEdge = state.centre - drumH / 2;
  if (running) (reversed ? tl.reverse() : tl.play());
});
