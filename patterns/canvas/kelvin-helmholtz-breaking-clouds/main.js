/**
 * Kelvin-Helmholtz breaking clouds. A slate deck on cream: wind shear rolls the deck into a
 * comb of curling crests, then the curls unwind into drifting comma shreds — the erased
 * ocean-wave sky. Hard-edged poster shading; every frame is a pure function of the stage
 * clock t, so the loop is seamless.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_A = 1.9; // seconds the flat deck holds
const GROW_T = 0.8; // seconds the crests take to curl up
const HOLD_B = 1.55; // seconds the curling combs hold
const BREAK_T = 0.45; // seconds one crest takes to shred
const HOLD_C = 1.8; // seconds the shredded remnant holds
const RESET_T = 0.7; // seconds to fall back to the flat deck
const CREST_X = [0.535, 0.665, 0.795, 0.918]; // crest positions, fraction of width
const CREST_STAGGER = 0.07; // seconds between crests taking up the curl
const BREAK_STAGGER = 0.07; // seconds between crests starting to shred
const BILLOW_AMP = 0.15; // crest height above the deck, fraction of height
const CREST_SIGMA = 0.072; // crest width, fraction of width
const CURL_TURNS = 2.2; // revolutions of a fully rolled crest
const DECK_TOP = 0.655; // deck top edge, fraction of height
const DECK_BOTTOM = 0.765; // deck underside, fraction of height

const INK = { deck: '#57606f', shade: '#454d5b', curl: '#5d6776', edge: '#f7f2e6' };
const CURL_RGB = [93, 103, 118];
const SKY_STOPS = [
  [0, '#f7f1e4'],
  [0.5, '#f2ecdf'],
  [0.78, '#ede5d5'],
  [1, '#e7ddc9'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const crestsEl = document.querySelector('[data-crests]');
const phaseEl = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const stopsRGB = SKY_STOPS.map(([p, c]) => [p, hex(c)]);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (u) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, u) => a + (b - a) * u;
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const T_BREAK = HOLD_A + GROW_T + HOLD_B;
const T_RESET = T_BREAK + BREAK_STAGGER * (CREST_X.length - 1) + BREAK_T + HOLD_C;
const LOOP = T_RESET + RESET_T;

let w = 1;
let h = 1;
let lastT = 0;
let lastCurls = -1;
let lastPhase = '';

// Sky colour at a y in pixels (the sky gradient spans 0 → the horizon at 0.86 h).
function skyAt(y) {
  const u = clamp01(y / (0.86 * h));
  for (let i = 1; i < stopsRGB.length; i++) {
    if (u <= stopsRGB[i][0]) {
      const f = (u - stopsRGB[i - 1][0]) / (stopsRGB[i][0] - stopsRGB[i - 1][0]);
      const a = stopsRGB[i - 1][1];
      const b = stopsRGB[i][1];
      return `rgb(${Math.round(lerp(a[0], b[0], f))},${Math.round(lerp(a[1], b[1], f))},${Math.round(lerp(a[2], b[2], f))})`;
    }
  }
  return rgb(stopsRGB[stopsRGB.length - 1][1]);
}

// Erase strokes: sky-coloured wipes that shred a broken crest and its deck.
const slashes = [];
for (let j = 0; j < CREST_X.length; j++) {
  for (let k = 0; k < 4; k++) {
    slashes.push({
      crest: j,
      dxo: -66 + k * 50 + (hash(j * 17 + k) - 0.5) * 22,
      y0: -0.115 - hash(j * 7 + k) * 0.02,
      len: 0.17 + hash(j * 23 + k) * 0.13,
      wdt: 9 + hash(j * 29 + k) * 9,
      tilt: (hash(j * 31 + k) - 0.5) * 34,
    });
  }
}

// Comma shards left drifting where a curl broke: four per crest.
const shards = [];
for (let j = 0; j < CREST_X.length; j++) {
  for (let k = 0; k < 4; k++) {
    shards.push({
      crest: j,
      a: hash(j * 41 + k) * Math.PI * 2,
      s: 4.5 + hash(j * 43 + k) * 4,
      drift: 22 + hash(j * 47 + k) * 20,
    });
  }
}

function crestStates(t) {
  const g = [];
  const b = [];
  for (let i = 0; i < CREST_X.length; i++) {
    if (t <= T_RESET) {
      g.push(ease((t - (HOLD_A + i * CREST_STAGGER)) / 0.75));
      b.push(ease((t - (T_BREAK + i * BREAK_STAGGER)) / BREAK_T));
    } else {
      const r = (t - T_RESET) / RESET_T;
      b.push(1 - ease(clamp01((r - i * 0.05) / 0.4)));
      g.push(1 - ease(clamp01((r - 0.4 - i * 0.05) / 0.55)));
    }
  }
  let sum = 0;
  for (const v of b) sum += v;
  return { g, b, bG: sum / CREST_X.length };
}

function draw(t) {
  const { g, b, bG } = crestStates(t);
  const horizon = 0.86 * h;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  for (const [p, c] of stopsRGB) sky.addColorStop(p, rgb(c));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  // High veil bands, hard-edged
  ctx.fillStyle = 'rgba(87,96,111,0.32)';
  ctx.fillRect(0, 0.14 * h, w, 0.012 * h);
  ctx.fillStyle = 'rgba(87,96,111,0.48)';
  ctx.fillRect(0, 0.235 * h, w, 0.02 * h);

  // Deck: top edge = flat line plus a Gaussian billow per crest, tattered once broken.
  const ampNow = (i) => BILLOW_AMP * h * (1 - 0.38 * b[i]) * g[i];
  const edgeY = (x) => {
    let e = 0;
    for (let i = 0; i < CREST_X.length; i++) {
      e += ampNow(i) * Math.exp(-(((x - CREST_X[i] * w) / (CREST_SIGMA * w)) ** 2));
    }
    e += bG * (h / 720) * (9 * Math.abs(Math.sin(x * 0.021 + 2.1)) + 6 * Math.abs(Math.sin(x * 0.047 + 0.7)));
    return DECK_TOP * h - e;
  };
  ctx.beginPath();
  ctx.moveTo(-2, DECK_BOTTOM * h + 2);
  ctx.lineTo(-2, edgeY(0));
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, edgeY(x));
  ctx.lineTo(w + 2, DECK_BOTTOM * h + 2);
  ctx.closePath();
  ctx.fillStyle = INK.deck;
  ctx.fill();
  ctx.fillStyle = INK.shade;
  ctx.fillRect(0, (DECK_BOTTOM - 0.052) * h, w, 0.052 * h + 2);

  // Lit top edge
  ctx.beginPath();
  ctx.moveTo(0, edgeY(0));
  for (let x = 8; x <= w + 8; x += 8) ctx.lineTo(x, edgeY(x));
  ctx.strokeStyle = INK.edge;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Curling crests: a tapering spiral above each billow, rolling downwind; a cream rim on
  // its outer edge. When a crest breaks, the spiral opens, gaps open in it, and comma
  // shards drift away downwind.
  ctx.lineCap = 'round';
  for (let i = 0; i < CREST_X.length; i++) {
    if (g[i] < 0.03) continue;
    const amp = BILLOW_AMP * h * (1 - 0.38 * b[i]) * g[i];
    const R = Math.max(16, amp * 0.55);
    const cx = CREST_X[i] * w + 0.012 * w * g[i];
    const cy = DECK_TOP * h - amp - R * 0.62;
    const turns =
      CURL_TURNS * g[i] * (1 - 0.45 * b[i]) + 0.14 * g[i] * Math.sin((Math.PI * 4 * t) / LOOP);
    const phi0 = Math.PI / 2 + 0.26 * g[i];
    const segs = 26;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < segs; k++) {
        if (b[i] > 0.06 && hash(i * 31 + k) < b[i] * 0.55) continue;
        const u0 = k / segs;
        const u1 = (k + 1) / segs;
        const r0 = R * (1 - 0.62 * u0) + (pass === 0 ? 7 : 0);
        const r1 = R * (1 - 0.62 * u1) + (pass === 0 ? 7 : 0);
        const a0 = phi0 + turns * 2 * Math.PI * u0;
        const a1 = phi0 + turns * 2 * Math.PI * u1;
        ctx.beginPath();
        ctx.moveTo(cx + r0 * Math.cos(a0), cy + r0 * Math.sin(a0));
        ctx.lineTo(cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1));
        ctx.lineWidth = pass === 0 ? 4.5 : 2.5 + 8.5 * (1 - u0);
        ctx.strokeStyle = pass === 0 ? 'rgba(247,242,230,0.92)' : rgb(CURL_RGB);
        ctx.stroke();
      }
    }
    if (b[i] > 0.05) {
      const dScale = Math.max(0.2, 1.15 - CREST_X[i]);
      for (const sh of shards) {
        if (sh.crest !== i) continue;
        const aa = sh.a + 0.6 * b[i];
        const px = cx + (R + 10) * Math.cos(aa) + b[i] * sh.drift * dScale;
        const py = cy + (R + 10) * Math.sin(aa) + b[i] * 12;
        ctx.beginPath();
        ctx.arc(px, py, sh.s, aa, aa + 2.3);
        ctx.strokeStyle = rgb(CURL_RGB, Math.max(0, 1 - 0.55 * b[i]));
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
  }

  // The erase: sky wipes through the broken crests, deck and curls together.
  for (const sl of slashes) {
    const bi = b[sl.crest];
    if (bi < 0.04) continue;
    const x = CREST_X[sl.crest] * w + sl.dxo;
    const y0 = (DECK_TOP + sl.y0) * h;
    const y1 = y0 + sl.len * h;
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, skyAt(y0));
    grad.addColorStop(1, skyAt(y1));
    ctx.globalAlpha = bi;
    ctx.strokeStyle = grad;
    ctx.lineWidth = sl.wdt;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + sl.tilt, (y0 + y1) / 2, x + sl.tilt * 0.35, y1);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Low foreground bands, hard-edged
  ctx.fillStyle = '#5a6373';
  ctx.fillRect(0, 0.845 * h, w, 0.016 * h);
  ctx.fillStyle = '#6e7787';
  ctx.fillRect(0, 0.905 * h, w, 0.028 * h);

  // Readouts follow the drawing
  let curls = 0;
  for (let i = 0; i < CREST_X.length; i++) if (g[i] > 0.35 && b[i] < 0.4) curls++;
  const phase = bG > 0.4 ? 'Shredding' : curls > 0 ? 'Curling' : 'Flat deck';
  if (curls !== lastCurls) {
    crestsEl.textContent = String(curls);
    lastCurls = curls;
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
