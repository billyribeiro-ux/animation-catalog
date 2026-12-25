/**
 * Planimeter parcel trace. A tract is drawn as a dashed plan on drafting paper; scroll walks
 * a polar planimeter along the boundary from the point of beginning. The two-arm instrument
 * is solved with two-bone IK against its pole inside the tract, the measuring wheel and the
 * carriage dial turn as the perimeter is eaten, the square-foot readout rolls, the loop
 * closes with a red tick, the area is stamped in red, and the instrument lifts off the sheet.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const VERTS = [
  [0.46, 0.26],
  [0.72, 0.16],
  [0.9, 0.4],
  [0.82, 0.78],
  [0.58, 0.88],
  [0.44, 0.62],
]; // tract corners as fractions of the viewport
const ANCHOR = { x: 0.695, y: 0.545 }; // planimeter pole, inside the tract
const ARM1 = 0.3; // first arm length, as a share of viewport height
const ARM2 = 0.27; // second arm length, as a share of viewport height
const TRACE = { from: 0.04, to: 0.6 }; // scroll window that walks the boundary
const CLOSE = { from: 0.6, to: 0.65 }; // red closing tick at the point of beginning
const STAMP = { from: 0.66, to: 0.76 }; // the red area stamp lands
const LIFT = { from: 0.76, to: 0.92 }; // the instrument lifts off the paper
const FINAL_SQFT = 187840; // area the dials settle on
const ACRES = '4.31';
const SCALE_FT = 1.9; // sheet feet per pixel, for the bearing table
const SCRUB = 0.7; // seconds the sheet lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const valueEl = document.querySelector('[data-value]');
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');
const statusEl = document.querySelector('[data-status]');

let W = 1;
let H = 1;
let s = 1;
let L1 = 1;
let L2 = 1;
let verts = [];
let edges = [];
let total = 1;
let anchor = { x: 0, y: 0 };
let centroid = { x: 0, y: 0 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const backOut = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * ((t - 1) ** 3) + c1 * ((t - 1) ** 2);
};
const fmt = (v) => {
  const padded = String(Math.round(v)).padStart(6, '0');
  return `${padded.slice(0, 3)},${padded.slice(3)}`;
};

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  s = H / 720;
  L1 = ARM1 * H;
  L2 = ARM2 * H;
  anchor = { x: ANCHOR.x * W, y: ANCHOR.y * H };
  verts = VERTS.map(([x, y]) => ({ x: x * W, y: y * H }));
  centroid = { x: 0, y: 0 };
  verts.forEach((v) => {
    centroid.x += v.x;
    centroid.y += v.y;
  });
  centroid.x /= verts.length;
  centroid.y /= verts.length;
  edges = [];
  total = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    edges.push({ a, b, len, cum: total });
    total += len;
  }
}

function pointAt(u) {
  const d = total * clamp01(u);
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    if (d <= edge.cum + edge.len || i === edges.length - 1) {
      const t = edge.len > 0 ? clamp01((d - edge.cum) / edge.len) : 0;
      return { x: edge.a.x + (edge.b.x - edge.a.x) * t, y: edge.a.y + (edge.b.y - edge.a.y) * t };
    }
  }
  return verts[0];
}

// Two-bone IK: place the elbow so the arm folds the same way all the way round.
function elbowTo(target) {
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const dist = Math.hypot(dx, dy) || 1;
  const reach = Math.min(dist, L1 + L2 - 0.5);
  const ux = dx / dist;
  const uy = dy / dist;
  const tx = anchor.x + ux * reach;
  const ty = anchor.y + uy * reach;
  const a = (L1 * L1 - L2 * L2 + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  return {
    x: anchor.x + ux * a - uy * h,
    y: anchor.y + uy * a + ux * h,
  };
}

// Bearing table along each edge; steep edges carry their label rotated along the line.
const LABEL_T = [0.5, 0.5, 0.5, 0.5, 0.42, 0.5];
const LABEL_OFF = [28, 42, 32, 28, 48, 32];
function drawBearings() {
  ctx.font = `600 ${Math.round(10.5 * s)}px "Inter Var", sans-serif`;
  ctx.textBaseline = 'middle';
  edges.forEach((edge, i) => {
    const dirx = edge.b.x - edge.a.x;
    const diry = edge.b.y - edge.a.y;
    const px = edge.a.x + dirx * LABEL_T[i];
    const py = edge.a.y + diry * LABEL_T[i];
    let nx = diry;
    let ny = -dirx;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    if (nx * (px - centroid.x) + ny * (py - centroid.y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    let deg = (Math.atan2(-diry, dirx) * 180) / Math.PI;
    if (deg > 90) deg -= 180;
    if (deg < -90) deg += 180;
    const label = `N ${Math.abs(Math.round(deg))}° ${deg >= 0 ? 'E' : 'W'} · ${Math.round(edge.len * SCALE_FT)} FT`;
    const tw = ctx.measureText(label).width;
    const steep = Math.abs(deg) > 55;
    const cx = px + nx * LABEL_OFF[i] * s;
    const cy = py + ny * LABEL_OFF[i] * s;
    // Steep edges run their label along the line, outside the parcel; the fold keeps the
    // text angle inside (-90, 90], so it reads bottom-to-top and never prints upside-down
    // nor across the boundary.
    let along = (Math.atan2(diry, dirx) * 180) / Math.PI;
    if (along > 90) along -= 180;
    if (along <= -90) along += 180;
    const theta = ((along - 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(cx, cy);
    if (steep) ctx.rotate(theta);
    ctx.fillStyle = 'rgba(242, 238, 226, 0.92)';
    ctx.beginPath();
    if (steep) ctx.roundRect(-10 * s, -tw / 2 - 6 * s, 20 * s, tw + 12 * s, 4 * s);
    else ctx.roundRect(-tw / 2 - 6 * s, -10 * s, tw + 12 * s, 20 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = '#3a362c';
    if (steep) {
      ctx.rotate(Math.PI / 2);
      ctx.fillText(label, -tw / 2, 0.5);
    } else {
      ctx.fillText(label, -tw / 2, 0.5);
    }
    ctx.restore();
  });
}

function drawStamp(t) {
  const e = backOut(t);
  ctx.save();
  ctx.translate(0.585 * W, 0.7 * H);
  ctx.rotate((-6 * Math.PI) / 180);
  const sc = 1.55 - 0.55 * e;
  ctx.scale(sc, sc);
  ctx.globalAlpha = Math.min(1, t * 1.8);
  ctx.strokeStyle = 'rgba(194, 51, 31, 0.92)';
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.roundRect(-86 * s, -40 * s, 172 * s, 80 * s, 8 * s);
  ctx.fillStyle = 'rgba(242, 238, 226, 0.88)';
  ctx.fill();
  ctx.fillStyle = 'rgba(194, 51, 31, 0.08)';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(178, 42, 24, 0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 ${Math.round(26 * s)}px "Mona Sans Var", sans-serif`;
  ctx.fillText('4.31 AC.', 0, -4 * s);
  ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
  ctx.letterSpacing = `${(1.4 * s).toFixed(1)}px`;
  ctx.fillText('LOOP CLOSED · SURVEY 7', 0, 24 * s);
  ctx.letterSpacing = '0px';
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawInstrument(u, lift) {
  const pt = pointAt(u);
  const arm = elbowTo(pt);
  const rise = 84 * s * lift;

  // Shadows stay on the paper while the instrument floats above them.
  ctx.save();
  ctx.globalAlpha = 0.2 * (1 - 0.7 * lift);
  ctx.fillStyle = '#1d1b16';
  ctx.beginPath();
  ctx.ellipse(anchor.x, anchor.y + 16 * s, 15 * s * (1 - 0.3 * lift), 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y + 13 * s, 12 * s * (1 - 0.3 * lift), 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 1 - 0.62 * lift;
  ctx.translate(0, rise);
  ctx.lineCap = 'round';

  // Pole to elbow to tracer, brass with a bright centreline.
  ctx.strokeStyle = '#8a6b3f';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(arm.x, arm.y);
  ctx.lineTo(pt.x, pt.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(207, 169, 107, 0.9)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(arm.x, arm.y);
  ctx.lineTo(pt.x, pt.y);
  ctx.stroke();

  // Pole weight and elbow joint.
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 11 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#a37e46';
  ctx.fill();
  ctx.strokeStyle = '#4a3a20';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 3 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#4a3a20';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(arm.x, arm.y, 6 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a86b';
  ctx.fill();
  ctx.stroke();

  // Carriage dial between elbow and tracer; the needle keeps the sweep.
  const dxx = pt.x + (arm.x - pt.x) * 0.32;
  const dyy = pt.y + (arm.y - pt.y) * 0.32;
  ctx.beginPath();
  ctx.arc(dxx, dyy, 24 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f3e8';
  ctx.fill();
  ctx.strokeStyle = '#4a3a20';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74, 58, 32, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(dxx + Math.cos(ang) * 20 * s, dyy + Math.sin(ang) * 20 * s);
    ctx.lineTo(dxx + Math.cos(ang) * 23 * s, dyy + Math.sin(ang) * 23 * s);
    ctx.stroke();
  }
  const needle = -Math.PI / 2 + u * Math.PI * 3.4;
  ctx.strokeStyle = '#c2331f';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(dxx, dyy);
  ctx.lineTo(dxx + Math.cos(needle) * 18 * s, dyy + Math.sin(needle) * 18 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dxx, dyy, 2.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#4a3a20';
  ctx.fill();

  // Measuring wheel rolling at the tracer point, with its needle pointer.
  const roll = (total * u) / (9 * s);
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 9 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a86b';
  ctx.fill();
  ctx.strokeStyle = '#4a3a20';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pt.x, pt.y);
  ctx.lineTo(pt.x + Math.cos(roll) * 8 * s, pt.y + Math.sin(roll) * 8 * s);
  ctx.stroke();
  ctx.strokeStyle = '#1d1b16';
  ctx.beginPath();
  ctx.moveTo(pt.x + Math.cos(roll) * 9 * s, pt.y + Math.sin(roll) * 9 * s);
  ctx.lineTo(pt.x + Math.cos(roll) * 15 * s, pt.y + Math.sin(roll) * 15 * s);
  ctx.stroke();

  ctx.restore();
}

function draw(p) {
  const u = clamp01((p - TRACE.from) / (TRACE.to - TRACE.from));

  // Drafting paper: graph grid, margin rule, corner ticks.
  ctx.fillStyle = '#f2eee2';
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  const minor = 44 * s;
  for (let x = minor, n = 1; x < W; x += minor, n++) {
    ctx.strokeStyle = n % 5 === 0 ? 'rgba(29, 27, 22, 0.12)' : 'rgba(29, 27, 22, 0.055)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = minor, n = 1; y < H; y += minor, n++) {
    ctx.strokeStyle = n % 5 === 0 ? 'rgba(29, 27, 22, 0.12)' : 'rgba(29, 27, 22, 0.055)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(29, 27, 22, 0.3)';
  ctx.strokeRect(26 * s, 26 * s, W - 52 * s, H - 52 * s);
  ctx.strokeStyle = 'rgba(29, 27, 22, 0.55)';
  const tick = (x, y, sx, sy) => {
    ctx.beginPath();
    ctx.moveTo(x + 14 * s * sx, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + 14 * s * sy);
    ctx.stroke();
  };
  tick(26 * s, 26 * s, 1, 1);
  tick(W - 26 * s, 26 * s, -1, 1);
  tick(26 * s, H - 26 * s, 1, -1);
  tick(W - 26 * s, H - 26 * s, -1, -1);

  drawBearings();

  // Swept polar sector: visualizes the area integrated around the pole as the wheel travels.
  const closeT = clamp01((p - CLOSE.from) / (CLOSE.to - CLOSE.from));
  const stampT = clamp01((p - STAMP.from) / (STAMP.to - STAMP.from));
  if (u > 0) {
    const probe = pointAt(u);
    ctx.save();
    ctx.beginPath();
    if (u >= 0.999) {
      verts.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
    } else {
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(verts[0].x, verts[0].y);
      for (const edge of edges) {
        if (edge.cum + edge.len <= total * u) ctx.lineTo(edge.b.x, edge.b.y);
        else break;
      }
      ctx.lineTo(probe.x, probe.y);
    }
    ctx.closePath();
    ctx.fillStyle = closeT > 0 ? 'rgba(194, 51, 31, 0.115)' : 'rgba(168, 126, 62, 0.11)';
    ctx.fill();
    ctx.clip();
    // Drafting hatch lines inside the swept sector (denser vermilion once the loop closes).
    const step = 16 * s;
    ctx.strokeStyle = closeT > 0 ? 'rgba(194, 51, 31, 0.15)' : 'rgba(138, 107, 63, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -H; x < W + H; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + H, H);
    }
    ctx.stroke();
    ctx.restore();
    if (u < 0.999) {
      ctx.save();
      ctx.setLineDash([4 * s, 5 * s]);
      ctx.strokeStyle = 'rgba(138, 107, 63, 0.48)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(verts[0].x, verts[0].y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // The plan: dashed where the wheel has not been, solid ink behind it.
  ctx.setLineDash([7 * s, 7 * s]);
  ctx.strokeStyle = 'rgba(29, 27, 22, 0.4)';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  verts.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(29, 27, 22, 0.45)';
  ctx.lineWidth = 1;
  for (const v of verts) {
    ctx.beginPath();
    ctx.moveTo(v.x - 5 * s, v.y);
    ctx.lineTo(v.x + 5 * s, v.y);
    ctx.moveTo(v.x, v.y - 5 * s);
    ctx.lineTo(v.x, v.y + 5 * s);
    ctx.stroke();
  }

  if (u > 0) {
    const probe = pointAt(u);
    ctx.strokeStyle = '#1d1b16';
    ctx.lineWidth = 2.8 * s;
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (const edge of edges) {
      if (edge.cum + edge.len <= total * u) ctx.lineTo(edge.b.x, edge.b.y);
      else break;
    }
    ctx.lineTo(probe.x, probe.y);
    ctx.stroke();
  }

  // Red closing tick at the point of beginning.
  if (closeT > 0) {
    const e = backOut(closeT);
    ctx.globalAlpha = closeT;
    ctx.beginPath();
    ctx.arc(verts[0].x, verts[0].y, 6.5 * s * e, 0, Math.PI * 2);
    ctx.fillStyle = '#c2331f';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(verts[0].x, verts[0].y, 12.5 * s * e, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(194, 51, 31, 0.68)';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (stampT > 0) drawStamp(stampT);

  drawInstrument(u, smooth(clamp01((p - LIFT.from) / (LIFT.to - LIFT.from))));

  // Readouts: rolling area, trace rail, loop status.
  valueEl.textContent = fmt(FINAL_SQFT * u);
  pctEl.textContent = `${String(Math.round(u * 100)).padStart(3, '0')}%`;
  barEl.style.transform = `scaleX(${u})`;
  const closed = p >= CLOSE.from + 0.005;
  statusEl.textContent = closed ? `Loop closed — ${ACRES} ac stamped` : 'Loop open — tracing the boundary';
  statusEl.classList.toggle('done', closed);
}

const state = { p: 0 };
layout();
draw(0);

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-run]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate: () => draw(state.p),
}).to(state, { p: 1, duration: 1 }, 0);

document.fonts.ready.then(() => draw(state.p));
window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
