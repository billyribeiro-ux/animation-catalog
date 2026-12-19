/**
 * Lake ice-out, day by day. Scroll advances the thaw over an aerial lake: the snow roof
 * rots grey, honeycomb ice darkens, black leads widen from every shore, then the sheet
 * booms apart into floes that drift away — leaving open water, a melt sheen and a rowboat.
 * The day, temperature and ice-percentage readouts are computed from the same geometry the
 * scene draws, so they always agree with the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAKE = { cx: 0.54, cy: 0.55, rx: 0.3, ry: 0.42 }; // lake centre and radii, fractions of the frame
const WOBBLE = [[3, 0.15, 1.7], [5, 0.09, 0.6], [9, 0.06, 2.4]]; // shoreline harmonics
const LEAD = { start: 4, grow: 150, from: 0.04, to: 0.8 }; // shore lead, design px and scroll span
const CRACK_COUNT = 7; // black leads working in from the shore
const CRACK_SEGS = 9;
const CRACK_STEP = 30;
const BREAK = [0.62, 0.68]; // the solid sheet fades out across this scroll span
const FLOE_SPAN = [0.68, 0.84]; // each floe begins leaving inside this span
const FLOE_SIZE = 54; // floe grid size, design px
const SPECKS = 1150; // honeycomb cells
const DAYS = 18; // days from white rot to ice out
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

const ICE_A = hex('#eeebe1');
const ICE_B = hex('#b9bcb4');
const ICE_C = hex('#8b959b');
const WATER = [hex('#1d3244'), hex('#4a6883')];
const LAND_A = hex('#ddd6c4');
const LAND_B = hex('#57614a');
const FLOE_TINT = hex('#a9b2b6');

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const caps = [...document.querySelectorAll('[data-cap]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const dayEl = document.querySelector('[data-day]');
const tempEl = document.querySelector('[data-temp]');
const iceEl = document.querySelector('[data-ice]');
const iceBar = document.querySelector('[data-icebar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let geom = null;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const W = width;
  const H = height;
  const u = H / 720;
  const RX = W * LAKE.rx;
  const RY = H * LAKE.ry;
  const CX = W * LAKE.cx;
  const CY = H * LAKE.cy;
  const shoreR = (th) => 1 + WOBBLE.reduce((s, [f, a, ph]) => s + a * Math.sin(f * th + ph), 0);

  const lake = new Path2D();
  const shorePts = [];
  const N = 220;
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * TAU;
    const x = CX + Math.cos(th) * RX * shoreR(th);
    const y = CY + Math.sin(th) * RY * shoreR(th);
    lake.lineTo(x, y);
    if (i < N) shorePts.push([x, y, th]);
  }
  lake.closePath();

  let area = 0;
  let perim = 0;
  for (let i = 0; i < shorePts.length; i++) {
    const [x, y, th] = shorePts[i];
    const r = shoreR(th);
    area += 0.5 * RX * r * RY * r * (TAU / N);
    const nx = shorePts[(i + 1) % shorePts.length];
    perim += Math.hypot(nx[0] - x, nx[1] - y);
  }

  const rng = mulberry32(7);
  const cracks = [];
  for (let c = 0; c < CRACK_COUNT; c++) {
    const base = shorePts[Math.floor((c / CRACK_COUNT) * shorePts.length)];
    let [x, y] = base;
    let ang = base[2] + Math.PI + (rng() - 0.5) * 0.8;
    const pts = [[x, y]];
    let len = 0;
    for (let s = 0; s < CRACK_SEGS; s++) {
      ang += (rng() - 0.5) * 0.7;
      x += Math.cos(ang) * CRACK_STEP * u;
      y += Math.sin(ang) * CRACK_STEP * u * 0.8;
      pts.push([x, y]);
      len += CRACK_STEP * u;
    }
    cracks.push({ pts, len });
  }
  const segs = [];
  for (const c of cracks) for (let i = 1; i < c.pts.length; i++) segs.push([c.pts[i - 1], c.pts[i]]);
  const segDist = (x, y) => {
    let d = Infinity;
    for (const [[ax, ay], [bx, by]] of segs) {
      const vx = bx - ax;
      const vy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
      d = Math.min(d, Math.hypot(x - (ax + vx * t), y - (ay + vy * t)));
    }
    return d;
  };
  const shoreK = (x, y) => {
    const dx = (x - CX) / RX;
    const dy = (y - CY) / RY;
    const rho = Math.hypot(dx, dy);
    if (rho > 1.15) return 2;
    return rho / shoreR(Math.atan2(dy, dx));
  };

  const specks = [];
  let tries = 0;
  while (specks.length < SPECKS && tries < 40000) {
    tries++;
    const x = CX + (rng() * 2 - 1) * RX * 1.18;
    const y = CY + (rng() * 2 - 1) * RY * 1.18;
    const k = shoreK(x, y);
    if (k > 1) continue;
    specks.push({ x, y, shoreD: (1 - k) * Math.min(RX, RY), crackD: segDist(x, y), r: 1.8 + rng() * 2.6, rot: rng() * Math.PI });
  }

  const floes = [];
  const step = FLOE_SIZE * u;
  for (let gx = CX - RX * 1.15; gx < CX + RX * 1.15; gx += step) {
    for (let gy = CY - RY * 1.15; gy < CY + RY * 1.15; gy += step) {
      const cxg = gx + step / 2;
      const cyg = gy + step / 2;
      const k = shoreK(cxg, cyg);
      if (k > 1 || (1 - k) * Math.min(RX, RY) < 84 * u) continue;
      const pts = [];
      for (const [ox, oy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        pts.push([gx + ox * step + (rng() - 0.5) * 22 * u, gy + oy * step + (rng() - 0.5) * 22 * u]);
      }
      floes.push({ cx: cxg, cy: cyg, pts, t0: FLOE_SPAN[0] + rng() * (FLOE_SPAN[1] - FLOE_SPAN[0]), drift: (rng() - 0.5) * 60 * u, area: step * step * 0.88 });
    }
  }

  const trees = Array.from({ length: 300 }, () => ({ x: rng() * W, y: rng() * H, r: 1.4 + rng() * 2.2 }));
  const bogs = Array.from({ length: 9 }, () => ({ x: rng() * W, y: rng() * H, rx: 50 + rng() * 110, ry: 22 + rng() * 40 }));
  const snow = Array.from({ length: 13 }, () => ({ x: rng() * W, y: rng() * H, rx: 34 + rng() * 70, ry: 14 + rng() * 26 }));
  const sheen = Array.from({ length: 18 }, () => ({ x: CX + (rng() * 2 - 1) * RX, y: CY + (rng() * 2 - 1) * RY, len: 50 + rng() * 190, w: 2.5 + rng() * 3 }));

  geom = { lake, cracks, specks, floes, trees, bogs, snow, sheen, RX, RY, CX, CY, u, area, perim, shoreR };
}

function leadWidth(p) {
  return (LEAD.start + LEAD.grow * smooth(LEAD.from, LEAD.to, p)) * geom.u;
}

function iceFrac(p) {
  const { area, perim, cracks, floes } = geom;
  const leadW = leadWidth(p);
  const crackWv = (2.5 + 15 * smooth(0.08, 0.75, p)) * geom.u;
  const rev = 0.35 + 0.65 * smooth(0.05, 0.7, p);
  let crackA = 0;
  for (const c of cracks) crackA += c.len * rev * crackWv * 0.8;
  const leadA = Math.min(area * 0.985, perim * leadW * 0.75);
  const base = Math.max(0, (area - leadA - crackA) / area);
  if (p <= BREAK[0]) return base;
  let floeA = 0;
  for (const f of floes) {
    const s = 1 - smooth(f.t0, f.t0 + 0.14, p);
    floeA += f.area * s * s;
  }
  const split = smooth(BREAK[0], BREAK[1], p);
  return base * (1 - split) + (floeA / area) * split;
}

function render(p) {
  const { lake, cracks, specks, floes, trees, bogs, snow, sheen, RX, RY, CX, CY, u, shoreR } = geom;
  const W = width;
  const H = height;
  const thaw = smooth(0.1, 0.95, p);
  const leadW = leadWidth(p);
  const crackW = (2.5 + 15 * smooth(0.08, 0.75, p)) * u;
  const crackRev = 0.35 + 0.65 * smooth(0.05, 0.7, p);
  const solA = 1 - smooth(BREAK[0], BREAK[1], p);
  const waterCol = mix(WATER[0], WATER[1], smooth(0.25, 1, p));
  const iceCol = p < 0.42 ? mix(ICE_A, ICE_B, smooth(0, 0.42, p)) : mix(ICE_B, ICE_C, smooth(0.42, 0.62, p));
  const floeCol = mix(ICE_B, FLOE_TINT, 0.4);

  // land: snow-dusted spruce thawing to dark muskeg
  ctx.fillStyle = mix(LAND_A, LAND_B, thaw);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(52,62,44,${0.14 + 0.14 * thaw})`;
  for (const b of bogs) {
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx * u, b.ry * u, 0.4, 0, TAU);
    ctx.fill();
  }
  const snowA = 0.6 * (1 - smooth(0.25, 0.8, p));
  if (snowA > 0.02) {
    ctx.fillStyle = `rgba(240,237,228,${snowA})`;
    for (const s of snow) {
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx * u, s.ry * u, 0.2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.fillStyle = `rgba(38,52,40,${0.2 + 0.5 * thaw})`;
  for (const t of trees) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * u, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(24,28,24,0.4)';
  ctx.lineWidth = 3 * u;
  ctx.stroke(lake);

  ctx.save();
  ctx.clip(lake);

  // open water under everything
  ctx.fillStyle = waterCol;
  ctx.fillRect(0, 0, W, H);
  const sheenA = 0.15 * smooth(0.5, 0.85, p);
  if (sheenA > 0.02) {
    ctx.fillStyle = `rgba(226,236,240,${sheenA})`;
    for (const s of sheen) ctx.fillRect(s.x, s.y, s.len * u, s.w * u);
  }

  // the solid sheet, before the boom
  if (solA > 0.02) {
    ctx.globalAlpha = solA;
    ctx.fillStyle = iceCol;
    ctx.fill(lake);
    ctx.globalAlpha = 1;
  }

  // black leads widening from the shore: stroke the shoreline, the clip keeps the inner half
  ctx.strokeStyle = waterCol;
  ctx.lineWidth = leadW * 2;
  ctx.stroke(lake);

  // dark cracks working inland; they belong to the sheet, so they leave with it
  ctx.strokeStyle = `rgba(20,36,52,${0.9 * solA})`;
  ctx.lineCap = 'round';
  ctx.lineWidth = crackW;
  const nPts = Math.max(2, Math.ceil(CRACK_SEGS * crackRev) + 1);
  for (const c of cracks) {
    ctx.beginPath();
    ctx.moveTo(c.pts[0][0], c.pts[0][1]);
    for (let i = 1; i < nPts; i++) ctx.lineTo(c.pts[i][0], c.pts[i][1]);
    ctx.stroke();
  }

  // honeycomb cells darken the sheet
  const cellA = smooth(0.3, 0.52, p) * (1 - smooth(0.58, 0.66, p));
  if (cellA > 0.02) {
    ctx.fillStyle = `rgba(74,86,96,${0.55 * cellA})`;
    for (const s of specks) {
      if (s.shoreD < leadW / 2 + 3 || s.crackD < crackW * 0.6) continue;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * 1.6 * u, s.r * u, s.rot, 0, TAU);
      ctx.fill();
    }
  }

  // floes after the boom
  if (p > BREAK[0] - 0.02) {
    for (const f of floes) {
      const s = 1 - smooth(f.t0, f.t0 + 0.14, p);
      if (s <= 0.02) continue;
      ctx.save();
      ctx.translate(f.cx + Math.max(0, p - BREAK[1]) * f.drift, f.cy);
      ctx.scale(s, s);
      ctx.beginPath();
      f.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - f.cx, y - f.cy) : ctx.moveTo(x - f.cx, y - f.cy)));
      ctx.closePath();
      ctx.fillStyle = floeCol;
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,74,88,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // the first rowboat off the dock
  const boatA = smooth(0.86, 0.93, p);
  if (boatA > 0.02) {
    const th = 2.35;
    const r = shoreR(th);
    const sx = CX + Math.cos(th) * RX * r;
    const sy = CY + Math.sin(th) * RY * r;
    const inx = CX - sx;
    const iny = CY - sy;
    const nl = Math.hypot(inx, iny) || 1;
    const off = (96 + 40 * smooth(0.86, 1, p)) * u;
    ctx.save();
    ctx.globalAlpha = boatA;
    ctx.translate(sx + (inx / nl) * off, sy + (iny / nl) * off);
    ctx.rotate(Math.atan2(iny, inx) + Math.PI / 2 + 0.25);
    const k = 1.15 * u;
    ctx.scale(k, k);
    ctx.strokeStyle = 'rgba(226,236,240,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-46, -11);
    ctx.lineTo(-82, -24);
    ctx.moveTo(-46, 11);
    ctx.lineTo(-82, 24);
    ctx.stroke();
    ctx.strokeStyle = '#3a3128';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-52, 16);
    ctx.moveTo(16, -2);
    ctx.lineTo(56, 16);
    ctx.stroke();
    ctx.fillStyle = '#2e2820';
    ctx.beginPath();
    ctx.moveTo(-56, 2);
    ctx.lineTo(-40, -9);
    ctx.lineTo(40, -9);
    ctx.quadraticCurveTo(60, -8, 62, 0);
    ctx.lineTo(40, 9);
    ctx.lineTo(-40, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1712';
    for (const ox of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(ox, -5, 5.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // readouts
  const day = 1 + Math.round(p * (DAYS - 1));
  dayEl.textContent = `DAY ${day}`;
  tempEl.textContent = `${Math.round(-4 + 12 * smooth(0.05, 1, p) + Math.sin(p * 8.5))} °C`;
  const frac = iceFrac(p);
  const pct = Math.round(frac * 100);
  iceEl.textContent = pct <= 2 ? 'ICE OUT' : `ICE ${pct}%`;
  iceBar.style.transform = `scaleX(${Math.max(0.02, frac)})`;
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p})`;
  const a1 = 1 - smooth(0.26, 0.34, p);
  const a2 = smooth(0.3, 0.38, p) * (1 - smooth(0.56, 0.64, p));
  const a3 = smooth(0.62, 0.7, p);
  [[caps[0], a1], [caps[1], a2], [caps[2], a3]].forEach(([el, a]) => {
    el.style.opacity = a.toFixed(3);
    el.style.visibility = a < 0.02 ? 'hidden' : 'visible';
  });
}

let dirty = true;
let lastP = -1;
const progress = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
};
window.addEventListener('scroll', () => {
  dirty = true;
}, { passive: true });
window.addEventListener('resize', () => {
  layout();
  dirty = true;
  lastP = -1;
});

layout();
document.fonts.ready.then(() => {
  dirty = true;
  lastP = -1;
});
function tick() {
  if (dirty) {
    dirty = false;
    const p = progress();
    if (p !== lastP) {
      lastP = p;
      render(p);
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
