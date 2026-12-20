/**
 * Gem faceting on the lap.
 *
 * A rough crystal dopped on the end of a swing arm is pressed against a spinning charged lap
 * wheel. Each grinding swing is indexed one notch (45 degrees) and cuts one more facet into
 * the stone; once the pavilion is fully cut a polish pass snaps the facets into brilliance
 * while the stone rides the lap, throwing its glow onto the wheel. Every frame is a pure
 * function of the loop clock, so the page warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.6;            // seconds in one full cut-and-polish cycle
const DESCEND = [0.12, 0.55]; // the arm settles the dopped stone onto the lap right away
const GRIND = [1.9, 3.8];    // grinding pass: one facet per indexed swing
const CUTS = 8;              // facets cut in the pass; the index gear steps 45 deg per facet
const BLAZE = 4.3;           // polish complete, the pavilion blazes from here on
const FADE_AT = 7.0;         // fade out; the cycle restarts on a fresh rough stone
const STONE_R = 0.23;        // stone radius as a fraction of the art height (~290 px across)
const WHEEL_R = 0.41;        // lap wheel radius as a fraction of the art height (~510 px across)
const WHEEL_SPIN = 13;       // wheel speed, radians per second of loop time
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (k) => {
  const q = clamp(k, 0, 1);
  return q * q * (3 - 2 * q);
};

// seeded jitter: rough crystal skin, wheel dressing, spark spread
const seed = [];
{
  let s = 11;
  for (let i = 0; i < 60; i++) {
    s = (s * 16807) % 2147483647;
    seed.push(s / 2147483647);
  }
}

// sprites painted once, blitted per frame
function radialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const gleam = radialSprite(256, [
  [0, 'rgba(255,240,204,0.9)'],
  [0.35, 'rgba(255,214,150,0.30)'],
  [1, 'rgba(255,214,150,0)'],
]);
const pool = radialSprite(256, [
  [0, 'rgba(255,232,190,0.75)'],
  [0.5, 'rgba(255,210,150,0.22)'],
  [1, 'rgba(255,210,150,0)'],
]);
const sheen = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  return c;
})();

let W = 640;
let H = 400;
let DPR = 1;
let art = { x: 0, y: 0, w: 640, h: 400 };
let wallA = null;
let wallB = null;
let t0 = -1;

function layout() {
  const box = stage.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(220, Math.round(box.height));
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cbox = copy.getBoundingClientRect();
  const inset = Math.round(Math.min(48, W * 0.05));
  if (W >= 700) {
    art = {
      x: Math.ceil(cbox.right) + inset,
      y: inset,
      w: Math.max(120, W - Math.ceil(cbox.right) - inset * 2),
      h: Math.max(120, H - inset * 2),
    };
  } else {
    art = {
      x: inset,
      y: Math.ceil(cbox.bottom) + 10,
      w: Math.max(120, W - inset * 2),
      h: Math.max(90, H - Math.ceil(cbox.bottom) - Math.round(inset * 1.4)),
    };
  }
  wallA = ctx.createLinearGradient(0, 0, 0, H);
  wallA.addColorStop(0, '#11141e');
  wallA.addColorStop(0.55, '#151a28');
  wallA.addColorStop(1, '#1a1f2e');
  wallB = ctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  wallB.addColorStop(0, 'rgba(0,0,0,0)');
  wallB.addColorStop(1, 'rgba(4,6,12,0.55)');
}

// machine geometry, recomputed from the art rect (pure, no state).
// The lap is a big disc at the lower right; the stone rides its upper-left rim.
function geometry() {
  const SR = Math.max(36, STONE_R * art.h);
  const WR = Math.max(36, WHEEL_R * art.h);
  const RY = WR * 0.94; // the lap is seen at a slight angle, so the disc is a touch squashed
  const wc = { x: art.x + 0.682 * art.w, y: art.y + 0.5 * art.h };
  const dirA = Math.PI + 0.28; // rim direction from wheel centre up to the contact point
  const cPt = { x: wc.x + Math.cos(dirA) * WR, y: wc.y + Math.sin(dirA) * RY };
  const press = WR + SR * 0.66;
  const S0 = { x: wc.x + Math.cos(dirA) * press, y: wc.y + Math.sin(dirA) * RY * (press / WR) };
  const pv = { x: art.x + 0.34 * art.w, y: art.y + 0.1 * art.h };
  const benchY = art.y + art.h * 0.88;
  return { SR, WR, RY, wc, dirA, cPt, S0, pv, benchY };
}

const LIFT_A = 0.42; // radians the arm starts swung up before settling onto the lap

function armAngle(t) {
  if (t <= DESCEND[0]) return LIFT_A;
  if (t < GRIND[0]) return lerp(LIFT_A, 0, smooth01((t - DESCEND[0]) / (DESCEND[1] - DESCEND[0])));
  if (t < GRIND[1]) return 0.024 * Math.sin((t - GRIND[0]) * 13);
  return 0.012 * Math.sin((t - GRIND[1]) * 4.5); // riding the lap through the polish
}

function grindKF(t) {
  const step = (GRIND[1] - GRIND[0]) / CUTS;
  if (t < GRIND[0]) return 0;
  return clamp((t - GRIND[0]) / step, 0, CUTS);
}

const facets = (t) => Math.min(CUTS, Math.floor(grindKF(t) + 1e-6));
const blaze = (t) => smooth01((t - 4.05) / (BLAZE - 4.05));
const sweepK = (t) => clamp((t - 4.0) / 0.25, 0, 1);

function drawBench(g, u, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#12161f';
  ctx.fillRect(art.x, g.benchY, art.w, art.y + art.h - g.benchY);
  ctx.fillStyle = '#333b52';
  ctx.fillRect(art.x, g.benchY, art.w, Math.max(1, 2 * u));
}

function drawWheel(t, g, u, alpha) {
  const { wc, WR, RY, dirA } = g;
  const a = t * WHEEL_SPIN;
  const b = blaze(t);
  const wet = clamp((t - 0.4) / 0.3, 0, 1); // charged slurry sits at the contact once the stone lands
  ctx.globalAlpha = alpha;
  // pedestal stand under the wheel
  ctx.beginPath();
  ctx.moveTo(wc.x - WR * 0.3, wc.y + RY * 0.55);
  ctx.lineTo(wc.x - WR * 0.5, g.benchY + 4 * u);
  ctx.lineTo(wc.x + WR * 0.5, g.benchY + 4 * u);
  ctx.lineTo(wc.x + WR * 0.3, wc.y + RY * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#1a2030';
  ctx.fill();
  ctx.strokeStyle = '#2c3550';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.stroke();
  // disc, lifted off the dark wall so the lap never reads dark-on-dark
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR, RY, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2e3854';
  ctx.fill();
  const face = ctx.createRadialGradient(wc.x + WR * 0.35, wc.y - RY * 0.4, WR * 0.1, wc.x, wc.y, WR);
  face.addColorStop(0, 'rgba(150,168,210,0.30)');
  face.addColorStop(0.6, 'rgba(150,168,210,0.08)');
  face.addColorStop(1, 'rgba(150,168,210,0)');
  ctx.fillStyle = face;
  ctx.fill();
  // rim: dark tyre edge, then a lit rim with a bright band toward the contact point
  ctx.lineWidth = Math.max(3, 7 * u);
  ctx.strokeStyle = '#151a29';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR - 2.5 * u, RY - 2.5 * u, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#5b6890';
  ctx.lineWidth = Math.max(2, 4 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR - 2.5 * u, RY - 2.5 * u, 0, dirA - 0.95, dirA + 0.95);
  ctx.strokeStyle = 'rgba(196,210,244,0.55)';
  ctx.stroke();
  // inner step ring and axle
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR * 0.86, RY * 0.86, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(170,185,225,0.14)';
  ctx.lineWidth = Math.max(1.5, 2.4 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wc.x, wc.y, Math.max(5, 13 * u), 0, Math.PI * 2);
  ctx.fillStyle = '#39435e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(wc.x, wc.y, Math.max(2, 5 * u), 0, Math.PI * 2);
  ctx.fillStyle = '#ffb36b';
  ctx.fill();
  // rotating charge, drawn three times for a spin smear
  const layerAlpha = [0.95, 0.45, 0.22];
  for (let layer = 0; layer < 3; layer++) {
    const la = a - layer * 0.42;
    ctx.globalAlpha = alpha * layerAlpha[layer];
    for (let i = 0; i < 26; i++) {
      const rr = WR * (0.3 + seed[i] * 0.52);
      const aa = seed[i + 26] * Math.PI * 2 + la;
      const px = wc.x + Math.cos(aa) * rr;
      const py = wc.y + Math.sin(aa) * rr * (RY / WR);
      ctx.fillStyle = i % 4 ? '#a9b4cf' : '#e2e8f5';
      ctx.fillRect(px - 1.6 * u, py - 1.6 * u, 3.2 * u, 3.2 * u);
    }
  }
  // rotating dash rings read the spin
  ctx.globalAlpha = alpha;
  ctx.setLineDash([14 * u, 24 * u]);
  ctx.lineDashOffset = -a * WR;
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR * 0.93, RY * 0.93, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(210,220,245,0.42)';
  ctx.lineWidth = Math.max(2, 3.2 * u);
  ctx.stroke();
  ctx.lineDashOffset = -a * WR * 0.86;
  ctx.beginPath();
  ctx.ellipse(wc.x, wc.y, WR * 0.62, RY * 0.62, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(190,200,230,0.16)';
  ctx.lineWidth = Math.max(1.5, 2.4 * u);
  ctx.stroke();
  ctx.setLineDash([]);
  // wet charged slurry arc at the contact point, lit while grinding and while blazing
  if (wet > 0) {
    ctx.globalAlpha = alpha * (0.32 + 0.5 * wet);
    ctx.beginPath();
    ctx.ellipse(wc.x, wc.y, WR * 0.985, RY * 0.985, 0, dirA - 0.5, dirA + 0.5);
    ctx.strokeStyle = 'rgba(255,214,150,0.9)';
    ctx.lineWidth = Math.max(3, 6 * u);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.28 * wet;
    ctx.beginPath();
    ctx.ellipse(wc.x, wc.y, WR * 0.965, RY * 0.965, 0, dirA - 1.0, dirA + 1.0);
    ctx.strokeStyle = 'rgba(255,224,170,0.8)';
    ctx.lineWidth = Math.max(6, 14 * u);
    ctx.stroke();
  }
}

function gearAngle(t) {
  const kf = grindKF(t);
  const gi = Math.floor(kf + 1e-6);
  const gk = kf - gi;
  return (gi + smooth01(gk)) * (Math.PI / 4);
}

// readout console, parked on the bench at the lower left of the machine where nothing covers it
function drawConsole(t, g, u, alpha) {
  const pw = 176 * u;
  const ph = 130 * u;
  const px = art.x + Math.max(4 * u, 0.008 * art.w);
  const py = art.y + art.h * 0.7;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8 * u);
  ctx.fillStyle = '#1d2436';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  ctx.fillStyle = '#39435e';
  for (const [fx, fy] of [[0.07, 0.09], [0.93, 0.09], [0.07, 0.91], [0.93, 0.91]]) {
    ctx.beginPath();
    ctx.arc(px + pw * fx, py + ph * fy, 2.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // index gear, one 45 degree step per facet
  const gx = px + pw * 0.23;
  const gy = py + ph * 0.58;
  const gr = Math.max(12, 23 * u);
  const ga = gearAngle(t);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(ga);
  ctx.fillStyle = '#4a5570';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillRect(-3.4 * u, -gr - 5 * u, 6.8 * u, 7 * u);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, gr, 0, Math.PI * 2);
  ctx.fillStyle = '#39435e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, gr * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb36b';
  ctx.fill();
  ctx.restore();
  ctx.font = `500 ${Math.max(8, Math.round(9 * u))}px "Inter Var", "Inter", sans-serif`;
  ctx.fillStyle = '#7d8598';
  ctx.textAlign = 'center';
  ctx.fillText('INDEX', gx, gy + gr + 13 * u);
  // facet readout, derived from the facets actually cut
  const n = facets(t);
  ctx.font = `600 ${Math.max(10, Math.round(13 * u))}px "Inter Var", "Inter", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  const tx = px + pw * 0.46;
  ctx.fillText(`FACET ${n}/8`, tx, py + ph * 0.4);
  ctx.fillText(`${String(n * 45).padStart(3, '0')}\u00B0`, tx, py + ph * 0.66);
}

// water-worn pebble: rounded irregular outline smoothed through midpoints
function roughPath(cx, cy, R) {
  const N = 11;
  const P = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    const r = R * (0.93 + seed[(i * 2) % 22] * 0.17) * (Math.sin(a) > 0 ? 1 : 0.94);
    P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.04]);
  }
  ctx.beginPath();
  ctx.moveTo((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2);
  for (let i = 1; i <= N; i++) {
    const c = P[i % N];
    const d = P[(i + 1) % N];
    ctx.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
  }
  ctx.closePath();
}

// --- the cut preform: straight-edged planes planed into the pebble ---
// Vertices in R units around the stone centre. The planes tile the whole cut face, so the
// silhouette straightens wherever a plane meets the edge, and the frosted rind survives only
// as a band over the top left (it shrinks again from the fifth facet on, as the table cut
// deepens). Three facets in, the face reads crown pale, pavilion right mid, pavilion deep.
function cutPlanes(cx, cy, R, n) {
  const kk = clamp((n - 4) / 2, 0, 1);
  const tl = [lerp(-0.62, -0.42, kk), lerp(-0.64, -0.875, kk)];
  const v = (p) => [cx + p[0] * R, cy + p[1] * R];
  const list = [
    { pts: [tl, [0.02, -0.925], [1.03, -0.885], [1.0, 0.32], [-1.0, 0.38]], fill: '#f6d298' },   // crown plane, pale amber
    { pts: [[0.02, 0.35], [1.0, 0.32], [0.55, 1.06], [0.02, 1.04]], fill: '#e8ae60' },           // pavilion right, mid amber
    { pts: [[-1.0, 0.38], [0.02, 0.35], [0.02, 1.04], [-0.5, 1.08]], fill: '#ad7838' },          // pavilion left, deep amber
    { pts: [[0.02, -0.925], [1.03, -0.885], [1.0, 0.32], [0.02, 0.35]], fill: '#f9dda6' },       // lit right crown bezel
    { pts: [[-1.0, 0.38], [-0.42, 0.365], [-0.24, 1.06], [-0.5, 1.08]], fill: '#a27136' },       // shaded left pavilion, outer
    { pts: [[0.44, 0.335], [1.0, 0.32], [0.55, 1.06], [0.285, 1.05]], fill: '#f0c07e' },         // lit right pavilion, outer
    { pts: [tl, [0.02, -0.925], [0.02, 0.35], [-1.0, 0.38]], fill: '#e6b56e' },                  // shaded left crown bezel
    { pts: [tl, [0.02, -0.925], [0.4, -0.862], [-0.26, -0.718]], fill: '#fbecc4' },              // table, lightest
  ];
  return list.slice(0, n).map((f) => ({ pts: f.pts.map(v), fill: f.fill }));
}

function star(x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.fillStyle = '#fffdf4';
  for (const rot of [0, Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(rot) * r, y + Math.sin(rot) * r);
    ctx.lineTo(x + Math.cos(rot + Math.PI / 2) * r * 0.16, y + Math.sin(rot + Math.PI / 2) * r * 0.16);
    ctx.lineTo(x + Math.cos(rot + Math.PI) * r, y + Math.sin(rot + Math.PI) * r);
    ctx.lineTo(x + Math.cos(rot + (3 * Math.PI) / 2) * r * 0.16, y + Math.sin(rot + (3 * Math.PI) / 2) * r * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r * 0.12), 0, Math.PI * 2);
  ctx.fill();
}

function drawStone(S, R, n, b, sk, t, u, alpha) {
  const cx = S.x;
  const cy = S.y;
  const gw = R; // girdle half width
  const gy = cy + R * 0.06; // girdle line
  const ty = cy - R * 0.46; // table line
  const tw = R * 0.46; // table half width
  const pr = cy + R * 1.04; // culet
  const roughA = alpha * (1 - b);
  const gemA = alpha * b;

  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(cx - gw, gy);
    ctx.lineTo(cx - tw, ty);
    ctx.lineTo(cx + tw, ty);
    ctx.lineTo(cx + gw, gy);
    ctx.lineTo(cx, pr);
    ctx.closePath();
  };

  // --- rough water-worn crystal, frosted and translucent ---
  if (roughA > 0.01) {
    ctx.globalAlpha = roughA;
    const body = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
    body.addColorStop(0, '#caa05e');
    body.addColorStop(0.55, '#b0834a');
    body.addColorStop(1, '#84633a');
    roughPath(cx, cy, R);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.2, 2 * u);
    ctx.strokeStyle = '#6b4f2c';
    ctx.stroke();
    ctx.save();
    roughPath(cx, cy, R);
    ctx.clip();
    // frosted, irregular skin: pale patches and fine specks
    for (let i = 0; i < 5; i++) {
      const px = cx + (seed[i * 3] - 0.5) * R * 1.3;
      const py = cy + (seed[i * 3 + 1] - 0.5) * R * 1.5;
      ctx.globalAlpha = roughA * 0.26;
      ctx.beginPath();
      ctx.ellipse(px, py, R * (0.2 + seed[i] * 0.12), R * (0.12 + seed[i + 1] * 0.1), seed[i + 2] * 3, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#ecd9ae' : '#9c7844';
      ctx.fill();
    }
    ctx.globalAlpha = roughA * 0.4;
    ctx.fillStyle = '#f4e8cd';
    for (let i = 0; i < 12; i++) {
      const px = cx + (seed[i + 20] - 0.5) * R * 1.7;
      const py = cy + (seed[i + 32] - 0.5) * R * 1.8;
      ctx.fillRect(px, py, 1.6 * u, 1.6 * u);
    }
    // faint internal fracture
    ctx.globalAlpha = roughA * 0.22;
    ctx.strokeStyle = '#f0e2bd';
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.5, cy - R * 0.2);
    ctx.lineTo(cx + R * 0.1, cy + R * 0.3);
    ctx.lineTo(cx + R * 0.45, cy + R * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  // --- facets ground into the rough skin: big flat planes that own the face ---
  if (n > 0 && roughA > 0.01) {
    ctx.lineJoin = 'round';
    for (const f of cutPlanes(cx, cy, R, n)) {
      ctx.globalAlpha = roughA;
      ctx.beginPath();
      ctx.moveTo(f.pts[0][0], f.pts[0][1]);
      for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i][0], f.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,242,206,0.95)';
      ctx.lineWidth = Math.max(1.6, 2.1 * u);
      ctx.stroke();
    }
  }

  // --- the finished brilliant, fading in with the polish ---
  if (gemA > 0.01) {
    ctx.globalAlpha = gemA;
    outline();
    const base = ctx.createLinearGradient(cx - R, cy - R * 0.5, cx + R, cy + R);
    base.addColorStop(0, '#d9a75d');
    base.addColorStop(0.5, '#f0c37e');
    base.addColorStop(1, '#f7d596');
    ctx.fillStyle = base;
    ctx.fill();
    const plane = (pts, col) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,243,216,0.55)';
      ctx.lineWidth = Math.max(1, 1.2 * u);
      ctx.stroke();
    };
    // crown: table, centre, lit right bezel, shaded left bezel
    plane([
      [cx - tw * 0.85, ty + R * 0.035],
      [cx + tw * 0.85, ty + R * 0.035],
      [cx + tw * 0.55, ty + R * 0.115],
      [cx - tw * 0.55, ty + R * 0.115],
    ], '#ffe9bd');
    plane([
      [cx - tw, ty + R * 0.02],
      [cx + tw, ty + R * 0.02],
      [cx, ty + R * 0.26],
    ], '#f3cd8b');
    plane([
      [cx + tw, ty + R * 0.02],
      [cx + gw, gy],
      [cx + gw * 0.62, gy - R * 0.02],
      [cx + tw * 0.16, ty + R * 0.17],
    ], '#fadda2');
    plane([
      [cx - tw, ty + R * 0.02],
      [cx - gw, gy],
      [cx - gw * 0.62, gy - R * 0.02],
      [cx - tw * 0.16, ty + R * 0.17],
    ], '#d8a75e');
    // pavilion mains, the light swinging right to left
    plane([
      [cx - gw, gy],
      [cx - gw * 0.45, gy + R * 0.02],
      [cx, pr],
    ], '#cf984e');
    plane([
      [cx - gw * 0.45, gy + R * 0.02],
      [cx, gy + R * 0.03],
      [cx, pr],
    ], '#eab668');
    plane([
      [cx, gy + R * 0.03],
      [cx + gw * 0.45, gy + R * 0.02],
      [cx, pr],
    ], '#f6cb85');
    plane([
      [cx + gw * 0.45, gy + R * 0.02],
      [cx + gw, gy],
      [cx, pr],
    ], '#f9d795');
    // inner glassy wash for translucency, plus the strong key highlight
    ctx.save();
    outline();
    ctx.clip();
    const wash = ctx.createRadialGradient(cx + R * 0.3, cy - R * 0.25, R * 0.05, cx, cy, R * 1.35);
    wash.addColorStop(0, 'rgba(255,244,210,0.30)');
    wash.addColorStop(0.5, 'rgba(255,244,210,0.08)');
    wash.addColorStop(1, 'rgba(120,80,30,0.22)');
    ctx.fillStyle = wash;
    ctx.fillRect(cx - R * 1.2, cy - R * 1.2, R * 2.4, R * 2.5);
    const hl = ctx.createLinearGradient(cx + R * 0.1, ty, cx + R * 0.95, gy);
    hl.addColorStop(0, 'rgba(255,255,255,0.95)');
    hl.addColorStop(0.55, 'rgba(255,252,240,0.35)');
    hl.addColorStop(1, 'rgba(255,252,240,0)');
    ctx.beginPath();
    ctx.moveTo(cx + R * 0.16, ty + R * 0.05);
    ctx.lineTo(cx + R * 0.52, ty + R * 0.05);
    ctx.lineTo(cx + R * 0.92, gy + R * 0.02);
    ctx.lineTo(cx + R * 0.6, gy + R * 0.02);
    ctx.closePath();
    ctx.fillStyle = hl;
    ctx.fill();
    // thin counter-glint on the shaded side
    ctx.globalAlpha = gemA * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.85, gy - R * 0.01);
    ctx.lineTo(cx - R * 0.62, ty + R * 0.07);
    ctx.lineTo(cx - R * 0.55, ty + R * 0.1);
    ctx.lineTo(cx - R * 0.8, gy + R * 0.02);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,246,224,0.7)';
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = gemA;
    // crisp outline and girdle
    outline();
    ctx.strokeStyle = 'rgba(255,236,196,0.9)';
    ctx.lineWidth = Math.max(1.4, 2 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,216,0.5)';
    ctx.lineWidth = Math.max(1, 1.1 * u);
    ctx.beginPath();
    ctx.moveTo(cx - gw * 0.98, gy);
    ctx.lineTo(cx + gw * 0.98, gy);
    ctx.stroke();
  }

  // polish sheen sweeping the stone
  if (sk > 0 && sk < 1 && gemA > 0.05) {
    ctx.save();
    outline();
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-0.5);
    const sxp = (sk * 3 - 1.5) * R;
    ctx.globalAlpha = alpha * 0.8;
    ctx.drawImage(sheen, sxp - 40 * u, -R * 1.3, 80 * u, R * 2.6);
    ctx.restore();
    ctx.globalAlpha = alpha;
  }

  // scintillation: several star flashes at full brilliance
  if (b > 0) {
    const pts = [
      [cx + tw * 0.7, ty + R * 0.05, 0.24],
      [cx - gw * 0.72, gy - R * 0.02, 0.19],
      [cx + gw * 0.55, cy + R * 0.4, 0.22],
      [cx - gw * 0.22, cy + R * 0.72, 0.16],
      [cx + tw * 0.1, ty + R * 0.12, 0.13],
    ];
    for (let i = 0; i < pts.length; i++) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 3.1 + i * 2.3);
      star(pts[i][0], pts[i][1], R * pts[i][2] * b * pulse, alpha * b * (0.65 + 0.35 * pulse));
    }
  }
}

function drawArmAndStone(t, g, u, alpha) {
  const A = armAngle(t);
  const ca = Math.cos(A);
  const sa = Math.sin(A);
  const ox = g.S0.x - g.pv.x;
  const oy = g.S0.y - g.pv.y;
  const S = { x: g.pv.x + ox * ca - oy * sa, y: g.pv.y + ox * sa + oy * ca };
  const grip = { x: S.x, y: S.y - g.SR * 1.02 };
  // mast from the top rail down to the swing pivot
  const topY = art.y + Math.max(6 * u, art.h * 0.03);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#333d5c';
  ctx.fillRect(g.pv.x - 5 * u, topY, 10 * u, g.pv.y - topY);
  ctx.fillRect(g.pv.x - 14 * u, topY, 28 * u, 6 * u);
  // counterweight stub behind the pivot
  const bx = g.pv.x - ca * 30 * u;
  const by = g.pv.y - sa * 30 * u;
  ctx.strokeStyle = '#2c3450';
  ctx.lineWidth = Math.max(4, 13 * u);
  ctx.beginPath();
  ctx.moveTo(g.pv.x, g.pv.y);
  ctx.lineTo(bx, by);
  ctx.stroke();
  // arm
  ctx.strokeStyle = '#4a5470';
  ctx.lineWidth = Math.max(3, 9 * u);
  ctx.beginPath();
  ctx.moveTo(g.pv.x, g.pv.y);
  ctx.lineTo(grip.x, grip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, 2.6 * u);
  ctx.beginPath();
  ctx.moveTo(g.pv.x, g.pv.y);
  ctx.lineTo(grip.x, grip.y);
  ctx.stroke();
  // pivot
  ctx.beginPath();
  ctx.arc(g.pv.x, g.pv.y, Math.max(4, 10 * u), 0, Math.PI * 2);
  ctx.fillStyle = '#59637f';
  ctx.fill();
  // dop chuck gripping the stone, rod running down into it
  ctx.beginPath();
  ctx.roundRect(S.x - g.SR * 0.3, grip.y - 13 * u, g.SR * 0.6, Math.max(8, 19 * u), 4 * u);
  ctx.fillStyle = '#39435e';
  ctx.fill();
  ctx.fillStyle = '#232a3d';
  ctx.beginPath();
  ctx.arc(S.x - g.SR * 0.16, grip.y + 6 * u, 2.6 * u, 0, Math.PI * 2);
  ctx.arc(S.x + g.SR * 0.16, grip.y + 6 * u, 2.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#39435e'; // the dop stem picks up the chuck's grey, not the wall's dark
  ctx.fillRect(S.x - 3 * u, grip.y + 4 * u, 6 * u, g.SR * 0.85);
  const n = facets(t);
  const b = blaze(t);
  drawStone(S, g.SR, n, b, sweepK(t), t, u, alpha);
  // brilliance: gleam around the stone and a glow thrown onto the lap at the contact
  if (b > 0) {
    ctx.globalAlpha = alpha * 0.5 * b;
    ctx.drawImage(gleam, S.x - g.SR * 1.7, S.y - g.SR * 1.7, g.SR * 3.4, g.SR * 3.4);
    ctx.globalAlpha = alpha * 0.55 * b;
    ctx.drawImage(pool, g.cPt.x - g.SR * 1.6, g.cPt.y - g.SR * 1.1, g.SR * 3.2, g.SR * 2.2);
    ctx.globalAlpha = alpha;
  }
}

const SPARK_T0 = 0.72; // slurry sparks from the moment the stone is seated on the lap

function drawSparks(t, g, u, alpha) {
  if (t <= SPARK_T0 || t >= GRIND[1]) return;
  const N = 18;
  const CYC = 0.05;
  const LIFE = 0.5;
  for (let i = 0; i < N * 2; i++) {
    const s = i % N;
    const burst = i < N ? 0 : 1; // two particles leave each slot, widening the fan
    const birth = SPARK_T0 + (Math.floor((t - SPARK_T0) / CYC) - s) * CYC;
    const age = t - birth + burst * CYC * 0.5;
    if (age <= 0 || age >= LIFE) continue;
    const th = -(0.5 + seed[s + burst * 7] * 1.0); // the fan leaves the contact point up and to the right, over the lap and clear of the stone
    const sp = (230 + seed[s + 13] * 220) * u;
    const vx = Math.cos(th) * sp;
    const vy = Math.sin(th) * sp;
    const px = g.cPt.x + vx * age;
    const py = g.cPt.y + vy * age + 500 * u * age * age;
    const k = 1 - age / LIFE;
    ctx.globalAlpha = alpha * Math.min(1, 0.3 + k);
    ctx.strokeStyle = (s + burst) % 3 === 0 ? '#f2ecda' : age < 0.14 ? '#ffdf9e' : '#ff8f42';
    ctx.lineWidth = Math.max(1.4, 3.2 * u * k + 1);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - vx * 0.028, py - vy * 0.028);
    ctx.stroke();
    if (age < 0.2) {
      // bright core on the young specks so the fan reads at a glance
      ctx.globalAlpha = alpha * Math.min(1, 0.35 + k);
      ctx.fillStyle = '#fff3da';
      ctx.fillRect(px - 1.5 * u, py - 1.5 * u, 3 * u, 3 * u);
    }
  }
  ctx.globalAlpha = alpha;
}

function render(nowMs) {
  const t = t0 < 0 ? 0 : ((nowMs - t0) / 1000) % LOOP;
  const alpha =
    Math.min(1, 0.85 + 0.15 * (t / 0.25)) *
    (t > FADE_AT ? Math.max(0, 1 - (t - FADE_AT) / (LOOP - FADE_AT)) : 1);
  const u = Math.max(0.45, art.h / 620);
  const g = geometry();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = wallA;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = wallB;
  ctx.fillRect(0, 0, W, H);
  drawBench(g, u, alpha);
  drawWheel(t, g, u, alpha);
  drawConsole(t, g, u, alpha);
  drawArmAndStone(t, g, u, alpha);
  drawSparks(t, g, u, alpha);
  ctx.globalAlpha = 1;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  layout();
}).observe(stage);

layout();
const warm = Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('500 16px "Inter Var"'),
  document.fonts.load('300 16px "Mona Sans Var"'),
]).catch(() => {});
warm.then(() => {
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
});
