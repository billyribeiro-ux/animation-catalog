/**
 * Noctilucent twilight ripples. Electric-blue filaments drift and braid high over a deep
 * twilight horizon, lit from below by a sun still under it; a rose dawn wash then rises and
 * fades the threads. Every frame is a pure function of the stage clock t, so the loop is
 * seamless: every phase in the drawing completes whole cycles per loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_A = 1.9; // seconds the faint threads hold
const BRAID_T = 0.8; // seconds the braid brightens
const HOLD_B = 1.55; // seconds the bright braid holds
const WASH_T = 0.55; // seconds the dawn wash takes
const HOLD_C = 1.8; // seconds the dawn wash holds
const RESET_T = 0.7; // seconds back to faint threads
const LOOP = HOLD_A + BRAID_T + HOLD_B + WASH_T + HOLD_C + RESET_T;

const LINES_A = 15; // primary ripple threads
const LINES_B = 8; // crossing threads that weave the braid
const BAND_TOP = 0.1; // noctilucent band, fraction of height
const BAND_BOT = 0.52;
const STARS = 110;
const DIM_AT_DAWN = 0.42; // brightness the threads keep at the dawn wash
const HORIZON = 0.66; // twilight horizon, fraction of height

// Sky stops over 0 → horizon: [stop, night, dawn]
const SKY = [
  [0.0, '#05081a', '#0a1128'],
  [0.34, '#0c1330', '#182750'],
  [0.58, '#1a2a52', '#31436e'],
  [0.78, '#2c3a64', '#5d4a78'],
  [0.9, '#43365e', '#a25c66'],
  [1.0, '#5a3c5e', '#d98a68'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sunEl = document.querySelector('[data-sun]');
const phaseEl = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const skyRGB = SKY.map(([p, a, b]) => [p, hex(a), hex(b)]);
const CORE = [220, 238, 255];
const CORE_DAWN = [232, 228, 244];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (u) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, u) => a + (b - a) * u;
const mixC = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u));

let w = 1;
let h = 1;
let lastT = 0;
let lastSun = '';
let lastPhase = '';

let seed = 29;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Stars: fixed field, twinkling with whole cycles per loop, gone at dawn.
const stars = [];
for (let i = 0; i < STARS; i++) {
  stars.push({
    x: rnd(),
    y: rnd() * 0.5,
    r: 0.7 + rnd() * 0.8,
    a: 0.35 + rnd() * 0.55,
    n: 2 + (i % 2),
    p: rnd() * Math.PI * 2,
  });
}

// Ripple threads. Each carries two travelling sine terms; the phase drifts are whole cycles
// per loop, so the wrap is invisible. Family B crosses the primary lines and makes the braid.
const linesA = [];
const linesB = [];
const makeLine = (y0, b) => ({
  y0,
  a1: (b ? 0.012 : 0.009) + rnd() * 0.011,
  l1: 0.16 + rnd() * 0.15,
  a2: 0.003 + rnd() * 0.004,
  l2: 0.05 + rnd() * 0.05,
  p1: rnd() * Math.PI * 2,
  p2: rnd() * Math.PI * 2,
  dir: rnd() > 0.5 ? 1 : -1,
  c1: 1 + (b ? Math.floor(rnd() * 2) : 0),
  c2: 1 + Math.floor(rnd() * 2),
  low: y0 > 0.38,
});
for (let i = 0; i < LINES_A; i++) {
  linesA.push(makeLine(BAND_TOP + ((i + 0.5) * (BAND_BOT - BAND_TOP)) / LINES_A, false));
}
for (let i = 0; i < LINES_B; i++) {
  linesB.push(makeLine(BAND_TOP + rnd() * (BAND_BOT - BAND_TOP), true));
}

function stages(t) {
  const t3 = HOLD_A + BRAID_T + HOLD_B;
  const t5 = t3 + WASH_T + HOLD_C;
  let bright = ease((t - HOLD_A) / BRAID_T);
  let dawn = ease((t - t3) / WASH_T);
  if (t > t5) {
    const r = (t - t5) / RESET_T;
    dawn = 1 - ease(r / 0.5);
    bright = 1 - ease(Math.max(0, (r - 0.45) / 0.55));
  }
  return { bright: clamp01(bright), dawn: clamp01(dawn) };
}

function strokePts(pts, dy, style, width) {
  ctx.beginPath();
  for (let k = 0; k < pts.length; k++) {
    if (k === 0) ctx.moveTo(pts[k][0], pts[k][1] + dy);
    else ctx.lineTo(pts[k][0], pts[k][1] + dy);
  }
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function draw(t) {
  const { bright, dawn } = stages(t);
  const horizon = HORIZON * h;

  // Sky: cobalt falling to a rose horizon; the rose rises with the dawn.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  for (const [p, night, day] of skyRGB) {
    sky.addColorStop(p, rgb(mixC(night, day, dawn)));
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  // Opaque ground below the horizon, so every later wash composites over solid colour.
  ctx.fillStyle = rgb(mixC(hex('#05070f'), hex('#140a12'), dawn));
  ctx.fillRect(0, horizon, w, h - horizon);

  // The hidden sun's glow under the horizon — the light that shines on the clouds from below.
  const glow = ctx.createRadialGradient(0.76 * w, horizon, 0, 0.76 * w, horizon, 0.42 * w);
  glow.addColorStop(0, `rgba(255,150,110,${0.1 + 0.42 * dawn})`);
  glow.addColorStop(1, 'rgba(255,150,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Stars, fading as the wash comes up.
  ctx.fillStyle = '#cdd8ff';
  for (const st of stars) {
    const a = st.a * (0.7 + 0.3 * Math.sin((2 * Math.PI * st.n * t) / LOOP + st.p)) * (1 - dawn);
    if (a < 0.04) continue;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Noctilucent filaments: a soft halo pass when bright, a crisp core, and a warm glint on
  // the underside of the lower threads — lit from below.
  const aG = lerp(0.55, 1, bright) * lerp(1, DIM_AT_DAWN, dawn);
  const coreW = lerp(1.2, 2.1, bright);
  const core = mixC(CORE, CORE_DAWN, dawn * 0.6);
  const drawFamily = (lines, alphaMul, wMul) => {
    for (const ln of lines) {
      const pts = [];
      for (let x = -20; x <= w + 20; x += 26) {
        const y =
          ln.y0 * h +
          ln.a1 * h * Math.sin((2 * Math.PI * x) / (ln.l1 * w) + ln.p1 + (ln.dir * 2 * Math.PI * ln.c1 * t) / LOOP) +
          ln.a2 * h * Math.sin((2 * Math.PI * x) / (ln.l2 * w) + ln.p2 - (ln.dir * 2 * Math.PI * ln.c2 * t) / LOOP);
        pts.push([x, y]);
      }
      const alpha = aG * alphaMul;
      if (bright > 0.12) {
        strokePts(pts, 0, `rgba(150,200,255,${0.16 * bright * alpha})`, 6 * wMul);
      }
      strokePts(pts, 0, rgb(core, alpha), coreW * wMul);
      if (ln.low) {
        strokePts(pts, 1.6, `rgba(255,206,180,${(0.16 + 0.3 * dawn) * alpha})`, 1.1);
      }
    }
  };
  drawFamily(linesA, 1, 1);
  drawFamily(linesB, 0.75, 0.8);

  // Dark ridge against the glow.
  const ridge = new Path2D();
  ridge.moveTo(0, 0.795 * h);
  ridge.lineTo(0.18 * w, 0.758 * h);
  ridge.lineTo(0.34 * w, 0.8 * h);
  ridge.lineTo(0.52 * w, 0.745 * h);
  ridge.lineTo(0.7 * w, 0.782 * h);
  ridge.lineTo(0.86 * w, 0.735 * h);
  ridge.lineTo(w, 0.775 * h);
  ridge.lineTo(w, h);
  ridge.lineTo(0, h);
  ridge.closePath();
  ctx.fillStyle = rgb(mixC(hex('#05070f'), hex('#0c0814'), dawn));
  ctx.fill(ridge);
  if (dawn > 0.03) {
    ctx.strokeStyle = `rgba(255,140,100,${0.28 * dawn})`;
    ctx.lineWidth = 1.5;
    ctx.stroke(ridge);
  }

  // Readouts follow the drawing: sun elevation and phase share the same two params.
  const elev = -12.8 + 4.6 * bright + 4.0 * dawn;
  const sunTxt = `−${Math.abs(elev).toFixed(1)}°`;
  const phase = dawn > 0.5 ? 'Dawn wash' : bright > 0.5 ? 'Bright braid' : 'Faint threads';
  if (sunTxt !== lastSun) {
    sunEl.textContent = sunTxt;
    lastSun = sunTxt;
  }
  if (phase !== lastPhase) {
    phaseEl.textContent = phase;
    lastPhase = phase;
  }
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
draw(0);
new ResizeObserver(() => {
  layout();
  draw(lastT);
}).observe(hero);

// The clock latches when the fonts are ready, so the gate's captures land on the stages.
let t0 = null;
function frame(now) {
  lastT = ((now - t0) / 1000) % LOOP;
  draw(lastT);
  requestAnimationFrame(frame);
}
const latch = () => {
  if (t0 !== null) return;
  t0 = performance.now();
  requestAnimationFrame(frame);
};
document.fonts.ready.then(latch);
setTimeout(latch, 1600);
