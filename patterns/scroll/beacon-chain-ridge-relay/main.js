/**
 * Beacon chain ridge relay — a hilltop signal line at dusk, lit by scroll.
 *
 * Six cairn braziers stand on stacked indigo ridges, the line climbing toward the far peak.
 * Scroll ignites them in order: each flame ramps up inside a short flare while smoke begins
 * to climb from it, until the whole range holds fire. Flames flicker and smoke drifts as the
 * only idle motion; ignition state is a pure function of scroll progress, so the readout
 * always agrees with the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IGNITION_START = 0.02; // scroll progress where the second beacon catches
const IGNITION_SPACING = 0.155; // scroll between successive ignitions
const IGNITION_RAMP = 0.05; // scroll a flame takes to reach full height
const FLARE_SIGMA = 0.02; // width of the ignition flare around its threshold
const BEACON_SCALE = 2.45; // one knob sizing cairn, post, bowl, flame, glow and smoke together
const WIND = 1; // how far smoke drifts to the right as it climbs
const SMOKE_SPEED = 0.13; // loops of the smoke conveyor per second
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const litEl = document.querySelector('[data-lit]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintStatic(g);
  staticLayer = c;
}

let progress = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
}
window.addEventListener('scroll', () => {
  readScroll();
  render(performance.now());
});
window.addEventListener('resize', () => {
  resize();
  readScroll();
});

function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}
const glowSprite = makeSprite(128, [
  [0, 'rgba(255,166,74,0.9)'],
  [0.35, 'rgba(255,140,58,0.32)'],
  [1, 'rgba(255,140,58,0)'],
]);
const smokeSprite = makeSprite(96, [
  [0, 'rgba(206,204,232,0.95)'],
  [0.45, 'rgba(196,194,224,0.5)'],
  [1, 'rgba(196,194,224,0)'],
]);

// Sky, moon, haze, ridges and mist never change with scroll: painted once into a cached
// layer at resize, then blitted each frame so the per-frame cost stays tiny.
let staticLayer = null;

function paintStatic(g) {
  let gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#12163e');
  gr.addColorStop(0.26, '#262e5e');
  gr.addColorStop(0.36, '#4c4c7c');
  gr.addColorStop(0.43, '#8a5f6e');
  gr.addColorStop(0.49, '#c47a56');
  gr.addColorStop(0.58, '#5c4a63');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8dfc2';
  g.globalAlpha = 0.9;
  g.beginPath();
  g.arc(W * 0.78, H * 0.15, 21, Math.PI * 0.5, Math.PI * 1.5, false);
  g.arc(W * 0.78 + 9, H * 0.15, 17.5, Math.PI * 1.5, Math.PI * 0.5, true);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
  gr = g.createRadialGradient(W * 0.8, H * 0.36, 0, W * 0.8, H * 0.36, W * 0.38);
  gr.addColorStop(0, 'rgba(255,150,80,0.10)');
  gr.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  const fog = (fy) => {
    const mg = g.createLinearGradient(0, fy - 26, 0, fy + 26);
    mg.addColorStop(0, 'rgba(195,198,232,0)');
    mg.addColorStop(0.5, 'rgba(195,198,232,0.13)');
    mg.addColorStop(1, 'rgba(195,198,232,0)');
    g.fillStyle = mg;
    g.fillRect(0, fy - 26, W, 52);
  };
  const mistYs = [0.46, 0.55, 0.64];
  RIDGES.forEach((ridge, i) => {
    g.beginPath();
    g.moveTo(0, H + 4);
    for (let x = 0; x <= W + 16; x += 16) {
      g.lineTo(x, ridge.at(x));
    }
    g.lineTo(W, H + 4);
    g.closePath();
    g.fillStyle = ridge.color;
    g.fill();
    if (i < mistYs.length) fog(H * mistYs[i]); // mist trailing each raised crest
  });
  // low fog banks crossing the front ridge's lower slopes, so the bottom of the
  // frame keeps some air in it
  fog(H * 0.73);
  fog(H * 0.84);
}

// A ridge is a smooth heightline through control points (fractions of the frame).
function makeRidge(pts) {
  return (x) => {
    const fx = x / W;
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1][0] < fx) i++;
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const u = clamp01((fx - x0) / (x1 - x0 || 1));
    const s = 0.5 - 0.5 * Math.cos(u * Math.PI);
    return (y0 + (y1 - y0) * s) * H;
  };
}

const RIDGES = [
  {
    color: '#7b81ad',
    pts: [
      [0, 0.475],
      [0.35, 0.425],
      [0.6, 0.4],
      [0.815, 0.375],
      [1, 0.45],
    ],
  }, // far
  {
    color: '#5b629a',
    pts: [
      [0, 0.6],
      [0.46, 0.585],
      [0.55, 0.545],
      [0.635, 0.462],
      [0.725, 0.44],
      [0.85, 0.49],
      [1, 0.53],
    ],
  }, // mid
  {
    color: '#3e4680',
    pts: [
      [0, 0.63],
      [0.46, 0.565],
      [0.55, 0.525],
      [0.75, 0.57],
      [1, 0.61],
    ],
  }, // near
  {
    color: '#262d5c',
    pts: [
      [0, 0.66],
      [0.37, 0.6],
      [0.6, 0.64],
      [1, 0.74],
    ],
  }, // nearest
].map((r) => ({ ...r, at: makeRidge(r.pts) }));

// The chain: nearest first, climbing ridge by ridge to the far peak.
const BEACONS = [
  { x: 0.37, ridge: 3, ignite: -1 },
  { x: 0.46, ridge: 2, ignite: IGNITION_START + 1 * IGNITION_SPACING },
  { x: 0.55, ridge: 2, ignite: IGNITION_START + 2 * IGNITION_SPACING },
  { x: 0.635, ridge: 1, ignite: IGNITION_START + 3 * IGNITION_SPACING },
  { x: 0.725, ridge: 1, ignite: IGNITION_START + 4 * IGNITION_SPACING },
  { x: 0.815, ridge: 0, ignite: IGNITION_START + 5 * IGNITION_SPACING },
].map((b, i) => ({ ...b, s: 1 - 0.076 * i, phase: i * 1.9 }));

function ridgePath(ridge) {
  ctx.beginPath();
  ctx.moveTo(0, H + 4);
  for (let x = 0; x <= W + 16; x += 16) {
    ctx.lineTo(x, ridge.at(x));
  }
  ctx.lineTo(W, H + 4);
  ctx.closePath();
}

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const STARS = Array.from({ length: 46 }, () => ({
  x: random(),
  y: random() * 0.3,
  r: 0.7 + random() * 1,
  phase: random() * 6.28,
}));

function drawBeacon(b, p, t) {
  const x = b.x * W;
  const crest = RIDGES[b.ridge].at(x);
  const s = b.s * BEACON_SCALE; // perspective size times the scene-wide beacon scale
  const lit = b.ignite < 0 ? 1 : clamp01((p - b.ignite) / IGNITION_RAMP);
  const z = (p - b.ignite) / FLARE_SIGMA;
  const flare = b.ignite < 0 || p < b.ignite ? 0 : Math.exp(-z * z);
  const flick = 1 + 0.12 * Math.sin(t * 7 + b.phase) + 0.05 * Math.sin(t * 12.3 + b.phase * 2);

  // smoke first: it climbs from behind the flame
  const smokeIn = b.ignite < 0 ? 1 : clamp01((p - b.ignite) / 0.12);
  if (smokeIn > 0.02) {
    const topY = crest - 62 * s;
    for (let j = 0; j < 5; j++) {
      const age = (t * SMOKE_SPEED + j * 0.21 + b.phase * 0.14) % 1;
      const py = topY - age * 150 * s;
      const px = x + (age * 55 * WIND + j * 5) * s + Math.sin(age * 5 + b.phase) * 7;
      const size = (10 + age * 30) * s * 2;
      ctx.globalAlpha = (1 - age) * 0.72 * smokeIn;
      ctx.drawImage(smokeSprite, px - size / 2, py - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // fire light on the crest and in the air
  if (lit > 0.01) {
    ctx.globalAlpha = lit * (0.42 + 0.1 * Math.sin(t * 5 + b.phase)) * (1 + flare * 1.4);
    const gr = 190 * s * (1 + flare * 0.7);
    ctx.drawImage(glowSprite, x - gr / 2, crest - 96 * s - gr / 2, gr, gr);
    ctx.globalAlpha = 1;
    const lg = ctx.createRadialGradient(x, crest, 0, x, crest, 110 * s);
    lg.addColorStop(0, `rgba(255,150,60,${0.3 * lit})`);
    lg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(x, crest + 4, 110 * s, 30 * s, 0, 0, 6.2832);
    ctx.fill();
  }

  // cairn of stacked stones
  ctx.fillStyle = '#171c40';
  ctx.strokeStyle = 'rgba(200,208,255,0.28)';
  ctx.lineWidth = 1;
  const rows = [
    [48, 15, -15],
    [38, 13, -28],
    [28, 12, -40],
  ];
  let topY = crest;
  for (const [w, h, yOff] of rows) {
    const yy = crest + yOff * s;
    ctx.beginPath();
    ctx.roundRect(x - (w * s) / 2, yy, w * s, h * s, 4 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - (w * s) / 2 + 3, yy + 1);
    ctx.lineTo(x + (w * s) / 2 - 3, yy + 1);
    ctx.stroke();
    topY = yy;
  }
  // post and brazier
  ctx.fillStyle = '#2a2352';
  ctx.fillRect(x - 2.5 * s, topY - 16 * s, 5 * s, 17 * s);
  const bowlY = topY - 20 * s;
  ctx.fillStyle = '#1c1740';
  ctx.beginPath();
  ctx.ellipse(x, bowlY, 17 * s, 8 * s, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,208,255,0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, bowlY, 17 * s, 8 * s, 0, Math.PI, 6.2832);
  ctx.stroke();

  // the flame: outer, mid, core, with a flare ring while it catches
  const fh = 38 * s * flick * lit * (1 + flare * 0.9);
  if (fh > 1) {
    const sway = Math.sin(t * 6 + b.phase) * 3 * s;
    ctx.fillStyle = '#ff8c3a';
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, bowlY);
    ctx.quadraticCurveTo(x - 11 * s + sway, bowlY - fh * 0.55, x + sway, bowlY - fh);
    ctx.quadraticCurveTo(x + 11 * s + sway, bowlY - fh * 0.55, x + 9 * s, bowlY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc25e';
    ctx.beginPath();
    ctx.moveTo(x - 5 * s, bowlY);
    ctx.quadraticCurveTo(x - 6 * s + sway * 0.7, bowlY - fh * 0.42, x + sway * 0.6, bowlY - fh * 0.72);
    ctx.quadraticCurveTo(x + 6 * s + sway * 0.7, bowlY - fh * 0.42, x + 5 * s, bowlY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.4, bowlY - fh * 0.3, 3 * s, fh * 0.22, 0, 0, 6.2832);
    ctx.fill();
    if (flare > 0.05) {
      ctx.strokeStyle = `rgba(255,214,140,${0.8 * flare})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, bowlY - fh * 0.4, (30 + 26 * (1 - flare)) * s, 0, 6.2832);
      ctx.stroke();
    }
  }
  return lit > 0.15;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const p = progress;

  // cached sky, moon, ember haze, ridges and mist
  ctx.drawImage(staticLayer, 0, 0, W, H);

  // stars
  ctx.fillStyle = '#dfe4ff';
  for (const st of STARS) {
    ctx.globalAlpha = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + st.phase));
    ctx.beginPath();
    ctx.arc(st.x * W, st.y * H, st.r, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // the relay
  let litCount = 0;
  for (const b of BEACONS) {
    if (drawBeacon(b, p, t)) litCount++;
  }

  litEl.textContent = `${litCount} / ${BEACONS.length}`;
  fillEl.style.transform = `scaleX(${p})`;
}

function mist(y) {
  const gr = ctx.createLinearGradient(0, y - 26, 0, y + 26);
  gr.addColorStop(0, 'rgba(195,198,232,0)');
  gr.addColorStop(0.5, 'rgba(195,198,232,0.13)');
  gr.addColorStop(1, 'rgba(195,198,232,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, y - 26, W, 52);
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
resize();
readScroll();
requestAnimationFrame(frame);
