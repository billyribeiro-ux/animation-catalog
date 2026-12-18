/**
 * Barchan migration, decade by decade. A side-section of a crescent dune on a gravel
 * plain, driven entirely by scroll progress: the windward face climbs, the slipface
 * avalanches in recurring sand slides, the horns stream forward, and the dune ends
 * parked over buried survey posts. A year readout and decade ticks sit in the corners.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;     // scroll track length, in viewport heights
const HORIZON = 0.52;     // horizon line, fraction of stage height
const DUNE_X0 = 0.34;     // dune centre at scroll 0, fraction of width
const DUNE_X1 = 0.66;     // dune centre at scroll 1
const DUNE_HW = 0.19;     // dune half width, fraction of width
const CREST_H0 = 0.24;    // crest height above the plain at 1976, fraction of height
const CREST_H1 = 0.30;    // crest height at 2026 — the windward face has climbed
const BASE_Y = 0.88;      // the plain line the dune sits on, fraction of height
const SLIDE_CYCLE = 0.2;  // scroll progress between avalanches
const SLIDE_LIFE = 0.7;   // fraction of a cycle a slide is in flight
const YEAR0 = 1976;       // first decade tick
const SPAN = 50;          // years the scroll spans
const POSTS_X = [0.6, 0.66, 0.72]; // survey posts, fraction of width
const POST_H = 0.075;     // post height above the plain, fraction of height
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a || 1), 0, 1);

function makeRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rnd = makeRand(9);
const STONES = Array.from({ length: 34 }, () => ({
  x: rnd(), y: rnd(), r: 1.6 + rnd() * 4.4,
  c: ['#a9835a', '#94714d', '#b99a6e', '#7c5c3c'][Math.floor(rnd() * 4)],
}));
const SALT = Array.from({ length: 10 }, () => rnd());
const GRAINS = Array.from({ length: 5 }, () => [rnd() * 2 - 1, rnd()]);

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const yearEl = document.querySelector('[data-year]');
const decadeEl = document.querySelector('[data-decade]');
const tickEls = [...document.querySelectorAll('[data-tick]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;
let U = 1;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.6, 1.3);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// The dune profile: gentle windward climb, steep slipface, then the forward horn.
function duneGeom(p) {
  const cx = lerp(DUNE_X0, DUNE_X1, p) * W;
  const hw = DUNE_HW * W;
  const ch = lerp(CREST_H0, CREST_H1, p) * H;
  const baseY = BASE_Y * H;
  const toeL = cx - hw;
  const crestX = cx + hw * 0.1;
  const toeR = cx + hw * 0.62;
  const hornLen = Math.min(lerp(0.45, 1.05, p) * hw, 0.97 * W - toeR);
  const hornH = 0.016 * H;
  return { cx, hw, ch, baseY, toeL, crestX, toeR, hornLen, hornH };
}

function duneSurfaceY(x, g) {
  if (x <= g.toeL - 2 || x >= g.toeR + g.hornLen) return g.baseY;
  if (x < g.crestX) {
    const t = clamp((x - g.toeL) / (g.crestX - g.toeL), 0, 1);
    return g.baseY - g.ch * Math.pow(t, 1.35);
  }
  if (x <= g.toeR) {
    const t = clamp((x - g.crestX) / (g.toeR - g.crestX), 0, 1);
    return g.baseY - g.hornH - (g.ch - g.hornH) * Math.pow(1 - t, 2.2);
  }
  const t = clamp((x - g.toeR) / (g.hornLen || 1), 0, 1);
  return g.baseY - g.hornH * (1 - t);
}

function slipY(t, g) {
  // the slipface between crest (t = 0) and its base (t = 1)
  return g.baseY - g.hornH - (g.ch - g.hornH) * Math.pow(1 - t, 2.2);
}

function draw(p) {
  const hz = HORIZON * H;
  // dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#f7e6c4');
  sky.addColorStop(0.6, '#f3cf9b');
  sky.addColorStop(1, '#edbd8a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, hz);
  // low sun, hazed, in the clear margin left of the copy block
  const sunX = 0.03 * W;
  const sunY = 0.455 * H;
  const halo = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 0.075 * H);
  halo.addColorStop(0, 'rgba(252,235,200,0.85)');
  halo.addColorStop(1, 'rgba(252,235,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 0.08 * H, sunY - 0.08 * H, 0.16 * H, 0.16 * H);
  ctx.fillStyle = '#fbe9c9';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 0.036 * H, 0, Math.PI * 2);
  ctx.fill();
  // distant dunes on the horizon
  ctx.fillStyle = 'rgba(216,162,110,0.4)';
  for (const [dx, dw] of [[0.52, 0.16], [0.72, 0.22], [0.9, 0.14]]) {
    ctx.beginPath();
    ctx.ellipse(dx * W, hz + 2, dw * W, 0.03 * H, 0, Math.PI, 0);
    ctx.fill();
  }
  // the gravel plain
  const plain = ctx.createLinearGradient(0, hz, 0, H);
  plain.addColorStop(0, '#dcb287');
  plain.addColorStop(1, '#bd9668');
  ctx.fillStyle = plain;
  ctx.fillRect(0, hz, W, H - hz);
  ctx.fillStyle = 'rgba(96,62,30,0.3)';
  ctx.fillRect(0, hz, W, 1.2);
  // scattered stones with their own dusk shadows
  for (const st of STONES) {
    const x = st.x * W;
    const y = hz + 0.05 * H + st.y * (H - hz - 0.06 * H);
    ctx.fillStyle = 'rgba(110,70,34,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + st.r * U * 1.4, y + st.r * U * 0.5, st.r * U * 1.3, st.r * U * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.ellipse(x, y, st.r * U, st.r * U * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // wind, streaming left to right, kept clear of the copy block
  ctx.strokeStyle = 'rgba(96,58,28,0.3)';
  ctx.lineWidth = 1.6 * U;
  for (let row = 0; row < 3; row++) {
    const y = (0.4 + row * 0.05) * H;
    const off = ((p * (150 + row * 60) * U) % 40) * U;
    for (let x = 0.37 * W + off; x < 0.95 * W; x += 40 * U) line(x, y, x + 18 * U, y);
  }

  const g = duneGeom(p);
  // long dusk shadow cast to the right
  const shadowEnd = Math.min(W - 4, g.toeR + lerp(0.5, 1.4, p) * g.hw);
  ctx.fillStyle = 'rgba(122,70,32,0.22)';
  ctx.beginPath();
  ctx.moveTo(g.toeL, g.baseY + 4 * U);
  ctx.lineTo(shadowEnd, g.baseY + 8 * U);
  ctx.lineTo(shadowEnd, g.baseY + 20 * U);
  ctx.lineTo(g.toeL, g.baseY + 12 * U);
  ctx.closePath();
  ctx.fill();

  // dune body
  const pts = [];
  const NW = 40;
  for (let i = 0; i <= NW; i++) {
    const x = g.toeL + ((g.crestX - g.toeL) * i) / NW;
    const t = i / NW;
    pts.push([x, g.baseY - g.ch * Math.pow(t, 1.35)]);
  }
  const SW = 30;
  for (let i = 1; i <= SW; i++) {
    const t = i / SW;
    pts.push([g.crestX + (g.toeR - g.crestX) * t, slipY(t, g)]);
  }
  const HW2 = 14;
  for (let i = 1; i <= HW2; i++) {
    const t = i / HW2;
    pts.push([g.toeR + g.hornLen * t, g.baseY - g.hornH * (1 - t)]);
  }
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineTo(g.toeR + g.hornLen, g.baseY + 2);
  ctx.lineTo(g.toeL, g.baseY + 2);
  ctx.closePath();
  ctx.fillStyle = '#e8a765';
  ctx.fill();
  // sunlit windward face
  ctx.beginPath();
  for (let i = 0; i <= NW; i++) {
    const [x, y] = pts[i];
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.lineTo(g.crestX, g.baseY + 2);
  ctx.lineTo(g.toeL, g.baseY + 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245,199,141,0.95)';
  ctx.fill();
  // slipface in shadow
  ctx.beginPath();
  ctx.moveTo(g.crestX, g.baseY - g.ch);
  for (let i = 1; i <= SW; i++) {
    const t = i / SW;
    ctx.lineTo(g.crestX + (g.toeR - g.crestX) * t, slipY(t, g));
  }
  ctx.lineTo(g.toeR, g.baseY + 2);
  ctx.lineTo(g.crestX, g.baseY + 2);
  ctx.closePath();
  const slip = ctx.createLinearGradient(g.crestX, g.baseY - g.ch, g.toeR, g.baseY);
  slip.addColorStop(0, '#a35c30');
  slip.addColorStop(1, '#8a4a26');
  ctx.fillStyle = slip;
  ctx.fill();
  // talus apron at the foot of the slipface
  ctx.fillStyle = 'rgba(240,192,138,0.9)';
  ctx.beginPath();
  ctx.ellipse(g.crestX + (g.toeR - g.crestX) * 0.72, g.baseY - 2, g.hw * 0.3, 0.03 * H, 0, Math.PI, 0);
  ctx.fill();
  // crest highlight
  ctx.strokeStyle = 'rgba(250,226,180,0.7)';
  ctx.lineWidth = 2.2 * U;
  ctx.beginPath();
  ctx.moveTo(g.crestX - g.hw * 0.06, g.baseY - g.ch * Math.pow((g.crestX - g.hw * 0.06 - g.toeL) / (g.crestX - g.toeL), 1.35) - 1);
  ctx.lineTo(g.crestX, g.baseY - g.ch);
  ctx.stroke();

  // old slide scars, then today's slide in flight
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(201,141,78,0.4)';
  ctx.lineWidth = 5 * U;
  for (const [a, b] of [[0.18, 0.5], [0.4, 0.78]]) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const t = lerp(a, b, i / 10);
      const x = g.crestX + (g.toeR - g.crestX) * t;
      i ? ctx.lineTo(x, slipY(t, g) + 3 * U) : ctx.moveTo(x, slipY(t, g) + 3 * U);
    }
    ctx.stroke();
  }
  const phase = (p / SLIDE_CYCLE) % 1;
  const q = phase < SLIDE_LIFE ? phase / SLIDE_LIFE : 0;
  if (q > 0.04) {
    const t0 = 0.06;
    const t1 = Math.min(1, 0.12 + 0.82 * q);
    const tongue = (width, colour) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = lerp(t0, t1, i / 12);
        const x = g.crestX + (g.toeR - g.crestX) * t;
        i ? ctx.lineTo(x, slipY(t, g) + width * 0.2) : ctx.moveTo(x, slipY(t, g) + width * 0.2);
      }
      ctx.stroke();
    };
    tongue(16 * U, '#efc08a');
    tongue(9 * U, '#f8d8a8');
    // grains tumbling ahead of the tongue's head
    ctx.fillStyle = 'rgba(248,216,168,0.95)';
    for (const [dx, f] of GRAINS) {
      const t = Math.min(1, t1 + 0.06 + f * 0.08);
      ctx.beginPath();
      ctx.arc(g.crestX + (g.toeR - g.crestX) * t + dx * 10 * U, slipY(t, g) + 4 * U, 2.4 * U, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineCap = 'butt';

  // saltation: grains hopping up the windward face
  for (let k = 0; k < SALT.length; k++) {
    const hp = ((p * 2.4) + SALT[k]) % 1;
    const x = g.toeL + hp * (g.crestX - g.toeL) * 1.12;
    const y = duneSurfaceY(x, g) - (16 + 34 * Math.sin(hp * Math.PI)) * U;
    if (x > g.crestX + g.hw * 0.1 || y > hz + 0.02 * H) continue;
    ctx.fillStyle = 'rgba(122,74,30,0.85)';
    ctx.beginPath();
    ctx.arc(x, y, 2.4 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,30,0.4)';
    ctx.lineWidth = 1.4 * U;
    line(x - 10 * U, y + 4 * U, x - 3 * U, y + 1 * U);
  }

  // survey posts, standing then buried in section
  for (const fx of POSTS_X) {
    const x = fx * W;
    const yBase = g.baseY - 4 * U;
    const yTop = yBase - POST_H * H;
    const surface = duneSurfaceY(x, g);
    const buriedHere = surface < yBase - 2;
    const capY = buriedHere ? Math.max(surface, yTop) : yTop;
    if (capY > yTop + 1) {
      // the part above the sand
      ctx.fillStyle = 'rgba(110,70,34,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 11 * U, (buriedHere ? surface : yBase) + 2, 11 * U, 3.4 * U, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#503318';
      ctx.fillRect(x - 4 * U, yTop, 8 * U, capY - yTop);
      // cream survey plate at the head
      ctx.fillStyle = '#f2e3c2';
      ctx.fillRect(x - 7 * U, yTop, 14 * U, 9 * U);
      ctx.strokeStyle = 'rgba(60,38,16,0.8)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - 7 * U, yTop, 14 * U, 9 * U);
    }
    if (buriedHere) {
      // the buried part reads through the section in dark cut tone
      ctx.fillStyle = '#3a2408';
      ctx.fillRect(x - 4 * U, capY, 8 * U, yBase - capY);
      ctx.strokeStyle = 'rgba(247,230,200,0.75)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x - 4 * U, capY, 8 * U, yBase - capY);
      ctx.setLineDash([]);
    }
  }
}

// --- Scroll wiring ----------------------------------------------------------------------------
function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

let last = -1;
function onScroll() {
  const p = progress();
  if (p === last) return;
  last = p;
  draw(p);
  const year = Math.round(YEAR0 + p * SPAN);
  const d = clamp(Math.floor(p * 5 + 1e-4), 0, 4) + 1;
  const tickIdx = p > 0.995 ? 5 : d - 1;
  yearEl.textContent = String(year);
  decadeEl.textContent = `Decade ${d} of 5 · ${YEAR0 + (d - 1) * 10}–${YEAR0 + d * 10}`;
  tickEls.forEach((el, i) => el.classList.toggle('on', i === tickIdx));
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  resize();
  last = -1;
  onScroll();
});
resize();
onScroll();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
  last = -1;
  onScroll();
});
