/**
 * Mobius strip caption loop. The strip is the standard parametrisation C(u) on a ring with an
 * across direction B(u) that twists by u/2, tilted toward the viewer and perspective
 * projected. The caption fills the strip's double cover twice over, so after one lap every
 * glyph lands exactly where a flipped copy of itself stood — a seamless loop. A glyph is only
 * drawn while its surface normal faces the viewer, which is what makes letters flip to the
 * underside at the silhouette edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 13; // seconds per full circuit of the strip
const TILT = 0.62; // radians the ring tips toward the viewer
const RADIUS_SHARE = 0.3; // ring radius, as a share of the viewport's short side
const HALF_WIDTH = 0.34; // half width of the strip, in radii
const PERSP = 2.6; // perspective distance, in radii
const GLYPH = 0.3; // caption size, in radii
const CAPTION = 'ONE SURFACE · TWO SIDES · ';
const EDGE_FADE = 0.5; // facing value at which a glyph is fully opaque
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CT = Math.cos(TILT);
const ST = Math.sin(TILT);
const text = CAPTION + CAPTION;
const N = text.length;
const STEP = (Math.PI * 4) / N;
const order = [];
for (let k = 0; k < N; k++) order.push(k);
const zb = new Float32Array(N);
const sx = new Float32Array(N);
const sy = new Float32Array(N);
const ang = new Float32Array(N);
const sc = new Float32Array(N);
const al = new Float32Array(N);
const pt = { x: 0, y: 0 };

let w = 1;
let h = 1;
let unit = 1;
let cx0 = 0;
let cy0 = 0;
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

function resize() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.min(w, h) * RADIUS_SHARE;
  cx0 = w * 0.62;
  cy0 = h * 0.5;
}

// A point on the strip surface: C(u) + B(u) * HALF_WIDTH * v, tilted and projected.
function stripPoint(u, v) {
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const sf = Math.sin(u / 2);
  const t = HALF_WIDTH * v * sf;
  const px = cu * (1 - t);
  const py = Math.cos(u / 2) * HALF_WIDTH * v;
  const pz = su * (1 - t);
  const yp = py * CT + pz * ST;
  const zp = pz * CT - py * ST;
  const s = PERSP / (PERSP - zp);
  pt.x = cx0 + px * unit * s;
  pt.y = cy0 + yp * unit * s;
  return s;
}

function placeGlyph(k, u) {
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const phi = u / 2;
  const cf = Math.cos(phi);
  const sf = Math.sin(phi);
  const yp = su * ST;
  const zp = su * CT;
  const s = PERSP / (PERSP - zp);
  sx[k] = cx0 + cu * unit * s;
  sy[k] = cy0 + yp * unit * s;
  ang[k] = Math.atan2(-cu * sf, -(cf * CT - su * sf * ST));
  sc[k] = s;
  const facing = -su * cf * CT + sf * ST;
  let a = Math.max(0, Math.min(1, facing / EDGE_FADE));
  a = a * a * (3 - 2 * a);
  const depth = Math.max(0, Math.min(1, (s - 0.7) / 0.8));
  al[k] = a * (0.45 + 0.55 * depth);
  zb[k] = zp;
}

function render(t) {
  const u0 = reduced ? 0.35 : ((t / LOOP) * Math.PI) % (Math.PI * 2);
  ctx.clearRect(0, 0, w, h);

  // The strip surface and its two edges.
  const M = 64;
  ctx.beginPath();
  for (let i = 0; i <= M; i++) {
    stripPoint((i / M) * Math.PI * 2, 1);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  for (let i = M; i >= 0; i--) {
    stripPoint((i / M) * Math.PI * 2, -1);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(239, 236, 226, 0.05)';
  ctx.fill();
  for (const v of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= M; i++) {
      stripPoint((i / M) * Math.PI * 2, v);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(239, 236, 226, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // The twist seam, marked with one accent dot.
  stripPoint(0, 0);
  ctx.fillStyle = 'rgba(255, 122, 60, 0.9)';
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // The caption, far side first, drawn only where the surface faces the viewer.
  for (let k = 0; k < N; k++) placeGlyph(k, u0 + k * STEP);
  order.sort((a, b) => zb[a] - zb[b]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const k of order) {
    if (al[k] < 0.03) continue;
    const size = Math.max(6, unit * GLYPH * sc[k]);
    ctx.save();
    ctx.translate(sx[k], sy[k]);
    ctx.rotate(ang[k]);
    ctx.font = `650 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.fillStyle = `rgba(239, 236, 226, ${al[k].toFixed(3)})`;
    ctx.fillText(text[k], 0, 0);
    ctx.restore();
  }
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

function start() {
  resize();
  render(0); // one synchronous frame so the page is never blank on capture
  requestAnimationFrame(frame);
}

const loaded = document.fonts.load('650 80px "Mona Sans Var"');
const fallback = new Promise((resolve) => setTimeout(resolve, 1500));
Promise.race([loaded, fallback]).then(start);
window.addEventListener('resize', resize);
