/**
 * Countdown formed by particles. Each number is sampled into exactly the same number of points,
 * ordered by angle around the numeral with a little noise stirred in, so particle i always takes
 * point i of the next number. A number holds as a swarm in which every particle circles its own
 * place; on the tick they all flare outward and spiral into the next number.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 3200; // particles; every number uses all of them
const LABELS = ['5', '4', '3', '2', '1', 'GO']; // the count, then the word it ends on
const HOLD = 0.8; // seconds a number holds before it breaks up
const FORM = 0.7; // seconds the next number takes to gather
const LEAD = 1.45; // seconds the first number holds before the count starts
const SIZE = 0.62; // numeral height as a share of the hero height
const ORBIT = 2.4; // px: radius each particle circles around its place while holding
const FLARE = 0.42; // share of its radius a particle swings outward mid-flight
const SWIRL = 0.5; // radians a particle turns through mid-flight
const STAGGER = 0.3; // share of FORM spread between the first and the last departure
const MIX = 0.3; // radians of noise stirred into the angle order; more scrambles the morph
const ACCENT = 6; // every nth particle takes the accent colour
const INKS = ['#16141a', '#d9481f']; // ink, then accent
const WEIGHT = 900; // font weight of the numerals
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

await document.fonts.load(`${WEIGHT} 100px 'Mona Sans Var'`);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const count = document.querySelector('[data-left]');
const phase = document.querySelector('[data-state]');
const TAU = Math.PI * 2;
const ease = (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);

let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const mask = document.createElement('canvas');
const mctx = mask.getContext('2d', { willReadFrequently: true });

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let centerX = 0;
let centerY = 0;
let shapes = []; // per label: angle and radius of every point around the numeral, in particle order
// Particle state for the flight in progress. Angles and radii are measured from the numeral's centre.
let px;
let py;
let a0;
let a1;
let r0;
let r1;
let turn;
let swirl;
let flare;
let delay;
let spinA;
let spinB;
let phaseA;
let phaseB;
let dot;
let cycle = -1; // which number the clock is on, to notice when the next one lands
let armed = false; // whether the flight out of the current number still has to start
let origin = performance.now(); // the count is read off the wall clock, so slow frames never slow it

/** Exactly COUNT points inside a label, by angle: the polar order is what pairs particles with points. */
function sample(text, fontPx) {
  const w = Math.ceil(fontPx * (text.length * 0.78 + 0.3));
  const h = Math.ceil(fontPx * 1.2);
  mask.width = w;
  mask.height = h;
  mctx.font = `${WEIGHT} ${fontPx}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  mctx.textAlign = 'center';
  mctx.textBaseline = 'alphabetic';
  mctx.fillStyle = '#fff';
  mctx.fillText(text, w / 2, fontPx * 1.02);
  // Points are measured from the middle of the glyph, so the numeral turns about its own centre.
  const box = mctx.measureText(text);
  const middle = fontPx * 1.02 - (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  const data = mctx.getImageData(0, 0, w, h).data;
  let area = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 120) area++;
  const pitch = Math.sqrt((area * 0.92) / COUNT); // a grid that yields a few more spots than needed
  const spots = [];
  for (let y = pitch / 2; y < h; y += pitch) {
    const row = Math.floor(y) * w;
    for (let x = pitch / 2; x < w; x += pitch) {
      if (data[(row + Math.floor(x)) * 4 + 3] > 120) spots.push(x - w / 2, y - middle);
    }
  }
  // Keep exactly COUNT spots: a partial shuffle picks them evenly out of the grid.
  const found = spots.length / 2;
  const xs = new Float32Array(COUNT);
  const ys = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const k = found > i ? i + ((random() * (found - i)) | 0) : (random() * found) | 0;
    xs[i] = spots[k * 2] + (random() - 0.5) * pitch * 0.6;
    ys[i] = spots[k * 2 + 1] + (random() - 0.5) * pitch * 0.6;
    if (found > i) {
      spots[k * 2] = spots[i * 2];
      spots[k * 2 + 1] = spots[i * 2 + 1];
    }
  }
  const keys = new Float32Array(COUNT);
  const order = [];
  for (let i = 0; i < COUNT; i++) {
    keys[i] = Math.atan2(ys[i], xs[i]) + (random() - 0.5) * MIX;
    order.push(i);
  }
  order.sort((a, b) => keys[a] - keys[b]);
  const angle = new Float32Array(COUNT);
  const radius = new Float32Array(COUNT);
  for (let rank = 0; rank < COUNT; rank++) {
    const i = order[rank];
    angle[rank] = Math.atan2(ys[i], xs[i]);
    radius[rank] = Math.sqrt(xs[i] * xs[i] + ys[i] * ys[i]);
  }
  return { angle, radius, pitch };
}

function build() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  if (w === W && h === H && shapes.length) return;
  W = w;
  H = h;
  unit = Math.max(0.5, Math.min(H / 720, W / 1280));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const portrait = W < H * 0.95;
  centerX = portrait ? W * 0.5 : W * 0.71;
  centerY = portrait ? H * 0.68 : H * 0.5;
  mctx.font = `${WEIGHT} 100px 'Mona Sans Var', 'Inter Var', sans-serif`;
  const cap = (mctx.measureText('0').actualBoundingBoxAscent || 72) / 100; // cap height per px of font size
  const room = portrait ? W * 0.8 : Math.min(centerX - W * 0.47, W - 40 - centerX) * 2; // width a numeral may take
  const numeral = Math.min((SIZE * H * (portrait ? 0.6 : 1)) / cap, (room / mctx.measureText('0').width) * 100);
  shapes = [];
  for (const label of LABELS) {
    // A word is set smaller than a numeral so it still fits the room.
    mctx.font = `${WEIGHT} 100px 'Mona Sans Var', 'Inter Var', sans-serif`;
    const fontPx = label.length > 1 ? Math.min(numeral * 0.86, (room / mctx.measureText(label).width) * 100) : numeral;
    shapes.push(sample(label, fontPx));
  }

  px = new Float32Array(COUNT);
  py = new Float32Array(COUNT);
  a0 = new Float32Array(COUNT);
  a1 = new Float32Array(COUNT);
  r0 = new Float32Array(COUNT);
  r1 = new Float32Array(COUNT);
  turn = new Float32Array(COUNT);
  swirl = new Float32Array(COUNT);
  flare = new Float32Array(COUNT);
  delay = new Float32Array(COUNT);
  spinA = new Float32Array(COUNT);
  spinB = new Float32Array(COUNT);
  phaseA = new Float32Array(COUNT);
  phaseB = new Float32Array(COUNT);
  dot = new Float32Array(COUNT);
  const first = shapes[0];
  for (let i = 0; i < COUNT; i++) {
    a1[i] = a0[i] = first.angle[i];
    r1[i] = r0[i] = first.radius[i];
    turn[i] = swirl[i] = flare[i] = delay[i] = 0;
    spinA[i] = 0.5 + random() * 0.9;
    spinB[i] = 0.5 + random() * 0.9;
    phaseA[i] = random() * TAU;
    phaseB[i] = random() * TAU;
    dot[i] = first.pitch * 0.5 * (1 + random() * 0.28);
  }
  cycle = -1;
  armed = false;
  origin = performance.now();
}

/** Every particle leaves the point it holds for the point with its own rank in the next number. */
function reform(target) {
  const shape = shapes[target];
  for (let i = 0; i < COUNT; i++) {
    a0[i] = a1[i];
    r0[i] = r1[i];
    a1[i] = shape.angle[i];
    r1[i] = shape.radius[i];
    turn[i] = ((a1[i] - a0[i] + Math.PI * 3) % TAU) - Math.PI; // the short way round
    swirl[i] = (random() - 0.5) * 2 * SWIRL;
    flare[i] = Math.max(r1[i], r0[i], 60 * unit) * FLARE * (0.5 + random());
    delay[i] = random() * STAGGER;
  }
}

function announce(index, stage) {
  const final = index === LABELS.length - 1;
  count.textContent = final ? 'T−00:00:00' : `T−00:00:0${LABELS.length - 1 - index}`;
  phase.textContent = final ? 'Liftoff' : stage;
}

function frame(now) {
  const time = now / 1000;
  const clock = (now - origin) / 1000;

  // Each cycle holds one number, then flies to the next. The first flight begins at LEAD.
  const span = HOLD + FORM;
  const t = clock - LEAD + HOLD;
  const round = clock < LEAD ? 0 : Math.floor(t / span);
  const index = round % LABELS.length;
  const local = clock < LEAD ? 0 : t - round * span;
  if (round !== cycle) {
    cycle = round;
    armed = true;
    announce(index, 'Hold');
  }
  const gathering = local >= HOLD;
  if (gathering && armed) {
    armed = false;
    reform((index + 1) % LABELS.length);
    announce(index, 'Gathering');
  }

  const flight = FORM * (1 - STAGGER);
  const orbit = ORBIT * unit;
  const floor = 24 * unit;
  for (let i = 0; i < COUNT; i++) {
    let angle = a1[i];
    let radius = r1[i];
    if (gathering) {
      const e = ease(Math.min(1, Math.max(0, (local - HOLD - delay[i] * FORM) / flight)));
      const bow = Math.sin(Math.PI * e);
      angle = a0[i] + turn[i] * e + swirl[i] * bow;
      radius = r0[i] + (r1[i] - r0[i]) * e + flare[i] * bow;
    }
    // The swarm never goes still: every particle circles its own place.
    angle += (Math.sin(time * spinA[i] + phaseA[i]) * orbit) / Math.max(radius, floor);
    radius += Math.cos(time * spinB[i] + phaseB[i]) * orbit;
    px[i] = centerX + Math.cos(angle) * radius;
    py[i] = centerY + Math.sin(angle) * radius;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (let tint = 0; tint < 2; tint++) {
    ctx.fillStyle = INKS[tint];
    ctx.beginPath();
    for (let i = tint ? 0 : 1; i < COUNT; i += tint ? ACCENT : 1) {
      if (tint === 0 && i % ACCENT === 0) continue;
      const r = dot[i];
      ctx.moveTo(px[i] + r, py[i]);
      ctx.arc(px[i], py[i], r, 0, TAU);
    }
    ctx.fill();
  }
  requestAnimationFrame(frame);
}

build();
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
