/**
 * Star fort plate, inked by scroll.
 *
 * Every mark on the plate is a pure function of scroll progress: the five bastion points
 * stake out with survey crosses, the moat and ramparts wash in with hachures, ravelins and
 * covered ways ink between the faces, the glacis grades flat while cannon smoke drifts from
 * the embrasures, and the powder magazine raises its flag at the gorge. Nothing animates on
 * its own, so the page settles the instant the scroll lands.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAGE1_END = 0.4; // scroll fraction where the bastion survey completes
const STAGE2_END = 0.72; // scroll fraction where moat, ravelins, covered ways complete
const SMOKE_START = 0.72; // scroll fraction where cannon smoke starts drifting
const SMOKE_LIFE = 0.09; // scroll span one smoke puff lives for
const FLAG_AT = 0.88; // scroll fraction where the magazine flag rises
const STAMP_AT = 0.95; // scroll fraction where the verification stamp lands
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const INK = '#2c2318';
const INK_SOFT = 'rgba(44, 35, 24, 0.62)';
const INK_FAINT = 'rgba(44, 35, 24, 0.32)';
const RED = '#a63b21';
const PAPER = '#ebe0c4';
const SANS = '"Inter Var", system-ui, sans-serif';
const SERIF = '"Lora Var", Georgia, serif';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.panel');
const stageEls = Array.from(document.querySelectorAll('[data-stage]'));
const countEl = document.querySelector('[data-count]');
const railEl = document.querySelector('[data-rail]');
const readoutEl = document.querySelector('[data-readout]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (t) => 1 - (1 - t) ** 3;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const A0 = -TAU * 0.2; // one apex points east so the trace clears the plate edges

// Ten-point star: alternating bastion apex (outer) and gorge (inner) vertices.
function ring(fApex, fGorge) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = A0 + (i * TAU) / 5;
    pts.push([Math.cos(a) * fApex, Math.sin(a) * fApex]);
    const b = a + TAU / 10;
    pts.push([Math.cos(b) * fGorge, Math.sin(b) * fGorge]);
  }
  return pts;
}

let W = 2;
let H = 2;
let U = 1;
let progress = 0;
let needsDraw = true;
let fort = null;
let mot = [];

const noiseImg = new Image();
let noiseReady = false;
noiseImg.onload = () => {
  noiseReady = true;
  needsDraw = true;
};
noiseImg.src = '/assets/noise.png';

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.max(0.6, Math.min(W / 1280, H / 720));
  const box = panel.getBoundingClientRect();
  const rx0 = box.right + 44 * U;
  const rx1 = W - 40;
  const ry0 = 58;
  const ry1 = H - 170;
  const outer = ring(1.13, 0.57); // moat outer edge, used to fit the fort in its region
  let mx = 0.001;
  let my = 0.001;
  for (const pt of outer) {
    mx = Math.max(mx, Math.abs(pt[0]));
    my = Math.max(my, Math.abs(pt[1]));
  }
  const R = Math.min((rx1 - rx0) / 2 / mx, (ry1 - ry0) / 2 / my);
  const cx = rx0 + (rx1 - rx0) / 2;
  const cy = ry0 + (ry1 - ry0) / 2;
  const toScreen = (pt) => [cx + pt[0] * R, cy + pt[1] * R];
  const polar = (r, a) => [cx + Math.cos(a) * r * R, cy + Math.sin(a) * r * R];
  const trace = ring(1, 0.44).map(toScreen);
  fort = { cx, cy, R, trace, moat: outer.map(toScreen), apexes: [], gorges: [], covered: [], ravelins: [], contours: [] };
  fort.region = [rx0, rx1, ry0, ry1];
  trace.forEach((pt, i) => {
    if (i % 2 === 0) fort.apexes.push(pt);
    else fort.gorges.push(pt);
  });
  // Covered way: a parallel line outside the middle stretch of every trace edge.
  for (let i = 0; i < 10; i++) {
    const a = trace[i];
    const b = trace[(i + 1) % 10];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    const mxp = (a[0] + b[0]) / 2 - cx;
    const myp = (a[1] + b[1]) / 2 - cy;
    if (nx * mxp + ny * myp < 0) {
      nx = -nx;
      ny = -ny;
    }
    const off = 0.2 * R;
    fort.covered.push([
      [a[0] + dx * 0.22 + nx * off, a[1] + dy * 0.22 + ny * off],
      [a[0] + dx * 0.78 + nx * off, a[1] + dy * 0.78 + ny * off],
    ]);
  }
  // Ravelins: kite-shaped works astride each curtain, sitting out in the ditch.
  for (let i = 0; i < 5; i++) {
    const g = fort.gorges[i];
    const ang = Math.atan2(g[1] - cy, g[0] - cx);
    const P = (r, da) => [cx + Math.cos(ang + da) * r * R, cy + Math.sin(ang + da) * r * R];
    fort.ravelins.push([P(0.5, 0), P(0.72, -0.155), P(0.95, 0), P(0.72, 0.155)]);
  }
  const mag = polar(0.2, Math.PI);
  fort.mag = { x: mag[0], y: mag[1], w: 0.16 * R, h: 0.1 * R };
  // The covered ways leave the ground before each salient open, so the label points at a stretch
  // that is drawn: the leftmost of the upper-left ones.
  const drawn = fort.covered
    .filter((seg) => (seg[0][1] + seg[1][1]) / 2 < cy - 0.55 * R)
    .sort((s, t) => s[0][0] - t[0][0])[0];
  fort.labels = [
    { text: 'RAVELIN', a: (18 * Math.PI) / 180, r: 1.1, align: 'left', target: polar(0.95, (36 * Math.PI) / 180) },
    { text: 'COVERED WAY', a: (216 * Math.PI) / 180, r: 1.34, align: 'right', target: [drawn[0][0] + (drawn[1][0] - drawn[0][0]) * 0.35, drawn[0][1] + (drawn[1][1] - drawn[0][1]) * 0.35] },
    { text: 'GLACIS', a: (144 * Math.PI) / 180, r: 1.38, align: 'right', target: polar(1.24, (156 * Math.PI) / 180) },
    { text: 'MAGAZINE', a: (8 * Math.PI) / 180, r: 0.3, align: 'left', target: [fort.mag.x + fort.mag.w / 2, fort.mag.y] },
  ];
  // Faint terrain contours ringing the whole work.
  const rnd = mulberry32(11);
  [1.55, 1.82].forEach((base, k) => {
    const pts = [];
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const rr = base * (1 + 0.14 * Math.sin(a * 3 + k * 1.7) + 0.07 * Math.sin(a * 5 + k));
      pts.push([cx + Math.cos(a) * rr * R, cy + Math.sin(a) * rr * R * 0.84]);
    }
    fort.contours.push(pts);
  });
  mot = [];
  for (let i = 0; i < 6; i++) {
    mot.push({ x: rnd() * W, y: rnd() * H, r: (140 + rnd() * 260) * U, a: 0.05 + rnd() * 0.06 });
  }
  needsDraw = true;
}

function pathOf(pts) {
  ctx.beginPath();
  pts.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  });
  ctx.closePath();
}

// Stroke an open polyline up to a fraction t of its length.
function strokePartial(pts, t) {
  const n = pts.length;
  if (n < 2 || t <= 0) return;
  const segs = [];
  let total = 0;
  for (let i = 0; i < n - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(l);
    total += l;
  }
  if (total <= 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  let remain = clamp01(t) * total;
  for (let i = 0; i < n - 1; i++) {
    const l = segs[i];
    if (remain >= l) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      remain -= l;
    } else {
      const k = l > 0 ? remain / l : 0;
      ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k);
      remain = 0;
    }
  }
  ctx.stroke();
}

function drawLabel(lb, t) {
  if (t <= 0) return;
  const x = fort.cx + Math.cos(lb.a) * lb.r * fort.R;
  const y = fort.cy + Math.sin(lb.a) * lb.r * fort.R;
  ctx.save();
  ctx.globalAlpha = t;
  ctx.strokeStyle = 'rgba(44, 35, 24, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(lb.target[0], lb.target[1]);
  ctx.stroke();
  ctx.fillStyle = 'rgba(166, 59, 33, 0.8)';
  ctx.beginPath();
  ctx.arc(lb.target[0], lb.target[1], 2.2 * U, 0, TAU);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(11 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(1.6 * U).toFixed(1)}px`;
  ctx.textAlign = lb.align;
  ctx.textBaseline = 'middle';
  ctx.fillText(lb.text, x + (lb.align === 'left' ? 6 * U : -6 * U), y);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawFurniture() {
  // Plate rules.
  ctx.strokeStyle = 'rgba(44, 35, 24, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.strokeStyle = 'rgba(44, 35, 24, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  // Compass rose.
  const cX = W - 118 * U;
  const cY = 128 * U;
  const r = 46 * U;
  ctx.save();
  ctx.translate(cX, cY);
  ctx.strokeStyle = 'rgba(44, 35, 24, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const r1 = i % 2 === 0 ? r * 0.94 : r * 0.62;
    const r0 = i % 2 === 0 ? r * 0.2 : r * 0.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.94);
  ctx.lineTo(6 * U, 0);
  ctx.lineTo(0, 6 * U);
  ctx.lineTo(-6 * U, 0);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 ${Math.round(13 * U)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 12 * U);
  ctx.restore();
  // Title cartouche.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  let yy = H - 128 * U;
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(13 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(2 * U).toFixed(1)}px`;
  ctx.fillText('PLATE VII — FORTIFICATION', W - 44 * U, yy);
  ctx.letterSpacing = '0px';
  yy += 24 * U;
  ctx.fillStyle = INK_SOFT;
  ctx.font = `italic 400 ${Math.round(15 * U)}px ${SERIF}`;
  ctx.fillText('Tracé of a pentagonal bastion fort', W - 44 * U, yy);
  yy += 21 * U;
  ctx.fillStyle = 'rgba(44, 35, 24, 0.5)';
  ctx.font = `italic 400 ${Math.round(12.5 * U)}px ${SERIF}`;
  ctx.fillText('engraved for the Atlas du Génie, 1706', W - 44 * U, yy);
  // Scale bar.
  const sbX = W - 296 * U;
  const sbY = H - 62 * U;
  const seg = 60 * U;
  ctx.fillStyle = INK;
  ctx.fillRect(sbX, sbY - 4 * U, seg * 2, 8 * U);
  ctx.fillStyle = PAPER;
  ctx.fillRect(sbX + seg * 2, sbY - 4 * U, seg * 2, 8 * U);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(sbX, sbY - 4 * U, seg * 4, 8 * U);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 ${Math.round(9 * U)}px ${SANS}`;
  ctx.textAlign = 'center';
  const ticks = ['0', '50', '100', '150', '200 T.'];
  ticks.forEach((t, i) => ctx.fillText(t, sbX + i * seg, sbY + 16 * U));
}

function drawContours() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 40, W - 80, H - 80);
  ctx.clip();
  ctx.strokeStyle = 'rgba(44, 35, 24, 0.13)';
  ctx.lineWidth = 1;
  fort.contours.forEach((pts) => {
    ctx.beginPath();
    pts.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.closePath();
    ctx.stroke();
  });
  ctx.restore();
}

function drawSurvey(p) {
  // Stakes at the five bastion points (the first two are already set when the page opens).
  for (let i = 0; i < 5; i++) {
    const t = smooth(-0.16 + i * 0.05, -0.1 + i * 0.05, p);
    if (t <= 0) continue;
    const ap = fort.apexes[i];
    ctx.save();
    ctx.translate(ap[0], ap[1]);
    ctx.globalAlpha = t;
    const s = 7 * U * (0.6 + 0.4 * t);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-s, -s);
    ctx.lineTo(s, s);
    ctx.moveTo(s, -s);
    ctx.lineTo(-s, s);
    ctx.stroke();
    ctx.strokeStyle = INK_FAINT;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 11 * U, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // Dashed sighting chords, drawn one after another.
  ctx.save();
  ctx.setLineDash([5 * U, 7 * U]);
  ctx.strokeStyle = INK_SOFT;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 5; i++) {
    const t = smooth(0.05 + i * 0.06, 0.12 + i * 0.06, p);
    if (t <= 0) continue;
    strokePartial([fort.apexes[i], fort.apexes[(i + 1) % 5]], t);
  }
  ctx.restore();
  // Bastion letters.
  {
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = `italic 600 ${Math.round(15 * U)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const LETTERS = ['A', 'B', 'C', 'D', 'E'];
    fort.apexes.forEach((ap, i) => {
      const t = smooth(-0.02 + i * 0.06, 0.04 + i * 0.06, p);
      if (t <= 0) return;
      ctx.globalAlpha = t;
      const ang = Math.atan2(ap[1] - fort.cy, ap[0] - fort.cx);
      ctx.fillText(LETTERS[i], ap[0] + Math.cos(ang) * 0.07 * fort.R, ap[1] + Math.sin(ang) * 0.07 * fort.R);
    });
    ctx.restore();
  }
}

function drawOutworks(p) {
  const tWash = smooth(0.4, 0.47, p);
  const tMoat = smooth(0.44, 0.52, p);
  const tHach = smooth(0.48, 0.6, p);
  const tCov = smooth(0.62, 0.7, p);
  const tGl = smooth(0.72, 0.84, p);
  // Graded glacis: a shaded band laid from the counterscarp at the rampart's foot out past
  // the covered ways, strongest where the slope rises to the works and flattening to
  // nothing toward the open ground. Inked first so every line above it stays crisp.
  if (tGl > 0) {
    const [rx0, rx1, ry0, ry1] = fort.region;
    const bands = fort.moat.map((a, i) => {
      const b = fort.moat[(i + 1) % fort.moat.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len;
      let ny = dx / len;
      const mxp = (a[0] + b[0]) / 2 - fort.cx;
      const myp = (a[1] + b[1]) / 2 - fort.cy;
      if (nx * mxp + ny * myp < 0) {
        nx = -nx;
        ny = -ny;
      }
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      let room = 1e9;
      if (nx > 1e-3) room = Math.min(room, (rx1 - mx) / nx);
      if (nx < -1e-3) room = Math.min(room, (mx - rx0) / -nx);
      if (ny > 1e-3) room = Math.min(room, (ry1 - my) / ny);
      if (ny < -1e-3) room = Math.min(room, (my - ry0) / -ny);
      const d = Math.max(0.16 * fort.R, Math.min(0.5 * fort.R, 0.82 * room));
      return { a, b, nx, ny, mx, my, d };
    });
    const bandFill = (x0, y0, x1, y1) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(150, 130, 92, ${(0.32 * tGl).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(150, 130, 92, ${(0.26 * tGl).toFixed(3)})`);
      g.addColorStop(0.72, `rgba(150, 130, 92, ${(0.045 * tGl).toFixed(3)})`);
      g.addColorStop(1, 'rgba(150, 130, 92, 0)');
      ctx.fillStyle = g;
    };
    bands.forEach((bd) => {
      bandFill(bd.mx, bd.my, bd.mx + bd.nx * bd.d, bd.my + bd.ny * bd.d);
      ctx.beginPath();
      ctx.moveTo(bd.a[0], bd.a[1]);
      ctx.lineTo(bd.b[0], bd.b[1]);
      ctx.lineTo(bd.b[0] + bd.nx * bd.d, bd.b[1] + bd.ny * bd.d);
      ctx.lineTo(bd.a[0] + bd.nx * bd.d, bd.a[1] + bd.ny * bd.d);
      ctx.closePath();
      ctx.fill();
    });
    // Close the band around each bastion salient so it reads as one graded slope. The two
    // corners sit at one shared distance so the fade lands exactly on the chord between
    // them, and both are pulled back where the plate margin leaves no room.
    for (let k = 0; k < bands.length; k += 2) {
      const e0 = bands[(k + bands.length - 1) % bands.length];
      const e1 = bands[k];
      const v = fort.moat[k];
      const room = (nx, ny) => {
        let r = 1e9;
        if (nx > 1e-3) r = Math.min(r, (rx1 - v[0]) / nx);
        if (nx < -1e-3) r = Math.min(r, (v[0] - rx0) / -nx);
        if (ny > 1e-3) r = Math.min(r, (ry1 - v[1]) / ny);
        if (ny < -1e-3) r = Math.min(r, (v[1] - ry0) / -ny);
        return r;
      };
      const dv = Math.min(e0.d, e1.d, 0.9 * room(e0.nx, e0.ny), 0.9 * room(e1.nx, e1.ny));
      if (dv <= 0.5) continue;
      const c0 = [v[0] + e0.nx * dv, v[1] + e0.ny * dv];
      const c1 = [v[0] + e1.nx * dv, v[1] + e1.ny * dv];
      bandFill(v[0], v[1], (c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2);
      ctx.beginPath();
      ctx.moveTo(v[0], v[1]);
      ctx.lineTo(c0[0], c0[1]);
      ctx.lineTo(c1[0], c1[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Moat wash, then the interior ground over it.
  if (tMoat > 0) {
    pathOf(fort.moat);
    ctx.fillStyle = `rgba(122, 136, 128, ${(0.3 * tMoat).toFixed(3)})`;
    ctx.fill();
  }
  pathOf(fort.trace);
  ctx.fillStyle = `rgba(196, 178, 138, ${(0.32 * tWash).toFixed(3)})`;
  ctx.fill();
  // Trace and moat edges, inked as the washes arrive.
  if (tWash > 0) strokePartial(fort.trace.concat([fort.trace[0]]), tWash);
  ctx.strokeStyle = `rgba(44, 35, 24, ${(0.85 * tWash).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  if (tWash > 0) strokePartial(fort.trace.concat([fort.trace[0]]), tWash);
  ctx.strokeStyle = `rgba(44, 35, 24, ${(0.5 * tMoat).toFixed(3)})`;
  ctx.lineWidth = 1.1;
  if (tMoat > 0) strokePartial(fort.moat.concat([fort.moat[0]]), tMoat);
  // Rampart hachures: short ticks perpendicular to every edge, pointing inward.
  if (tHach > 0) {
    ctx.strokeStyle = `rgba(44, 35, 24, ${(0.5 * tHach).toFixed(3)})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const a = fort.trace[i];
      const b = fort.trace[(i + 1) % 10];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len;
      let ny = dx / len;
      const mxp = (a[0] + b[0]) / 2 - fort.cx;
      const myp = (a[1] + b[1]) / 2 - fort.cy;
      if (nx * mxp + ny * myp > 0) {
        nx = -nx;
        ny = -ny;
      }
      const n = Math.max(3, Math.floor(len / (11 * U)));
      ctx.beginPath();
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = a[0] + dx * t;
        const y = a[1] + dy * t;
        const l = (6 + (k % 2) * 4) * U;
        ctx.moveTo(x, y);
        ctx.lineTo(x + nx * l, y + ny * l);
      }
      ctx.stroke();
    }
  }
  // Ravelins, one after another.
  fort.ravelins.forEach((rv, i) => {
    const t = smooth(0.46 + i * 0.028, 0.51 + i * 0.028, p);
    if (t <= 0) return;
    pathOf(rv);
    ctx.fillStyle = `rgba(150, 150, 132, ${(0.35 * t).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(44, 35, 24, ${(0.8 * t).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  });
  // Covered ways along the faces.
  if (tCov > 0) {
    ctx.strokeStyle = `rgba(44, 35, 24, ${(0.75 * tCov).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    fort.covered.forEach((seg) => strokePartial(seg, tCov));
  }
  drawLabel(fort.labels[0], smooth(0.56, 0.62, p));
  drawLabel(fort.labels[1], smooth(0.68, 0.74, p));
}

function drawGlacisMagazine(p) {
  const t3 = smooth(STAGE2_END, STAGE2_END + 0.1, p);
  const tGl = smooth(0.72, 0.84, p);
  // Glacis grading: ticks beyond the covered ways, longer and sparser as the slope flattens.
  if (tGl > 0) {
    ctx.strokeStyle = `rgba(44, 35, 24, ${(0.34 * tGl).toFixed(3)})`;
    ctx.lineWidth = 1;
    fort.covered.forEach((seg) => {
      const a = seg[0];
      const b = seg[1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len;
      let ny = dx / len;
      const mxp = (a[0] + b[0]) / 2 - fort.cx;
      const myp = (a[1] + b[1]) / 2 - fort.cy;
      if (nx * mxp + ny * myp < 0) {
        nx = -nx;
        ny = -ny;
      }
      const n = Math.max(4, Math.floor(len / ((15 + 6 * t3) * U)));
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = a[0] + dx * t;
        const y = a[1] + dy * t;
        const l = (9 + 12 * t3) * U * (0.7 + (0.6 * ((k * 7) % 5)) / 4);
        ctx.moveTo(x, y);
        ctx.lineTo(x + nx * l, y + ny * l);
      }
      ctx.stroke();
    });
  }
  drawLabel(fort.labels[2], smooth(0.8, 0.86, p));
  // Powder magazine at the gorge.
  const tMag = smooth(0.8, 0.86, p);
  if (tMag > 0) {
    const m = fort.mag;
    ctx.save();
    ctx.globalAlpha = tMag;
    ctx.fillStyle = 'rgba(196, 178, 138, 0.55)';
    ctx.fillRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h);
    ctx.strokeStyle = 'rgba(44, 35, 24, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m.x - m.w / 2, m.y);
    ctx.lineTo(m.x + m.w / 2, m.y);
    ctx.stroke();
    ctx.restore();
  }
  drawLabel(fort.labels[3], tMag);
  // The magazine's flag.
  const tFlag = smooth(FLAG_AT, FLAG_AT + 0.06, p);
  if (tFlag > 0) {
    const m = fort.mag;
    const bx = m.x + m.w / 2;
    const by = m.y - m.h / 2;
    ctx.save();
    ctx.globalAlpha = tFlag;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - 22 * U);
    ctx.stroke();
    const fw = 15 * U * easeOut(tFlag);
    const fh = 8 * U;
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(bx, by - 22 * U);
    ctx.lineTo(bx + fw, by - 22 * U + fh * 0.4);
    ctx.lineTo(bx, by - 22 * U + fh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawSmoke(p) {
  const t = p - SMOKE_START;
  if (t <= 0) return;
  // Three embrasures keep a cyclic drift going for the whole glacis stage: each puff's age
  // wraps over SMOKE_LIFE of scroll, so the smoke still stands in the plate at the last stop.
  // The drift stays inside the plate's drawing region, short of the rules.
  const [rx0, rx1, ry0, ry1] = fort.region;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx0, ry0, rx1 - rx0, ry1 - ry0);
  ctx.clip();
  [0, 1, 2].forEach((i, e) => {
    const ap = fort.apexes[i];
    const ang = Math.atan2(ap[1] - fort.cy, ap[0] - fort.cx);
    for (let k = 0; k < 3; k++) {
      const cyc = (((t - e * 0.021 - (k * SMOKE_LIFE) / 3) % SMOKE_LIFE) + SMOKE_LIFE) % SMOKE_LIFE;
      const age = cyc / SMOKE_LIFE;
      const sway = Math.sin((i * 3 + k) * 2.1) * 0.05 * age;
      const d = 1.1 + age * 0.3;
      const x = fort.cx + Math.cos(ang + sway) * d * fort.R;
      const y = fort.cy + Math.sin(ang + sway) * d * fort.R - age * 14 * U;
      const r = (6 + age * 26) * U;
      // A held core keeps each puff legible on the shaded plate; a plain fade-out vanished there.
      const a = 0.62 * (1 - age) * smooth(0, 0.15, age);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(112, 104, 90, ${a.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(112, 104, 90, ${(a * 0.6).toFixed(3)})`);
      g.addColorStop(1, 'rgba(112, 104, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawStamp(p) {
  const t = smooth(STAMP_AT, STAMP_AT + 0.03, p);
  if (t <= 0) return;
  const x = W - 165 * U;
  const y = H - 195 * U;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12);
  const sc = 1 + (1 - easeOut(t)) * 0.5;
  ctx.scale(sc, sc);
  ctx.globalAlpha = 0.85 * t;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-72 * U, -26 * U, 144 * U, 52 * U, 8 * U);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-66 * U, -20 * U, 132 * U, 40 * U, 6 * U);
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(12 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
  ctx.fillText('DU ROY · VERIFIED', 0, -6 * U);
  ctx.font = `500 ${Math.round(10 * U)}px ${SANS}`;
  ctx.letterSpacing = '0px';
  ctx.fillText('ATLAS DU GÉNIE · 1706', 0, 10 * U);
  ctx.restore();
}

const ROMAN = ['I', 'II', 'III'];
let lastStage = -1;
let lastPct = -1;

function updateDom(p) {
  const bands = [
    [-0.2, STAGE1_END],
    [STAGE1_END, STAGE2_END],
    [STAGE2_END, 1.2],
  ];
  const f = 0.045;
  stageEls.forEach((el, i) => {
    const ain = i === 0 ? 1 : smooth(bands[i][0], bands[i][0] + f, p);
    const aout = i === stageEls.length - 1 ? 1 : 1 - smooth(bands[i][1] - f, bands[i][1], p);
    const al = Math.min(ain, aout);
    el.style.opacity = al.toFixed(3);
    el.style.visibility = al > 0.02 ? 'visible' : 'hidden';
    el.style.transform = `translateY(${(((1 - ain) * 16 + (1 - aout) * -12)).toFixed(1)}px)`;
  });
  const idx = p < STAGE1_END ? 0 : p < STAGE2_END ? 1 : 2;
  if (idx !== lastStage) {
    lastStage = idx;
    countEl.textContent = ROMAN[idx];
  }
  railEl.style.transform = `scaleX(${p.toFixed(4)})`;
  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    readoutEl.textContent = String(pct).padStart(3, '0');
  }
}

function render(p) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  for (const b of mot) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, `rgba(146, 120, 74, ${b.a})`);
    g.addColorStop(1, 'rgba(146, 120, 74, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  if (noiseReady) {
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(noiseImg, 0, 0, W, H);
    ctx.restore();
  }
  drawFurniture();
  drawContours();
  drawSurvey(p);
  drawOutworks(p);
  drawGlacisMagazine(p);
  drawSmoke(p);
  drawStamp(p);
  updateDom(p);
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
  needsDraw = true;
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => (needsDraw = true));

layout();
onScroll();
render(progress);

(function frame() {
  if (needsDraw) {
    needsDraw = false;
    render(progress);
  }
  requestAnimationFrame(frame);
})();
