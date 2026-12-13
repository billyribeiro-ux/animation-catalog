/**
 * Nautical chart position fix — a copperplate sea chart worked by the scroll.
 *
 * The chart is a fixed canvas redrawn every frame as a pure function of scroll progress.
 * Three bearing lines swing off the lighthouse, the point and the island, cross in a
 * small "cocked hat" triangle, a red flag drops on the mark and the depth soundings ink
 * in around it. Engraved coasts with hachures, a compass rose, rhumb lines, the ship's
 * dotted track and a brass parallel rule finish the plate. No animation library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // height of the scroll track, in viewports (set in CSS too)
const BEARINGS = [
  // origin (fraction), settled bearing (deg, shaped so the hat reads), label bearing (deg),
  // start rotation (rad), swing window, ruled-growth window (the line is laid progressively)
  { ox: 0.045, oy: 0.4, deg: 96, nom: 95, rot0: 0.17, win: [-0.15, 0.18], grow: [-0.15, -0.06] },
  { ox: 0.895, oy: 0.305, deg: 256, nom: 256, rot0: -0.06, win: [0.4, 0.545], grow: [0.4, 0.6] },
  { ox: 0.43, oy: 0.795, deg: 33, nom: 31, rot0: 0.19, win: [0.48, 0.72], grow: [0.48, 0.54] },
];
const HAT_FADE = [0.8, 0.88]; // the cocked-hat triangle fills in
const FLAG_DROP = [0.84, 0.94]; // the red flag falls on the mark
const SOUNDINGS_FADE = [0.8, 0.95]; // the depth numbers ink in, staggered
const ROSE = { x: 0.74, y: 0.62, r: 0.105 }; // compass rose, fraction of the width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const chapters = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');

let W = 2;
let H = 2;
let DPR = 1;

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

const INK = '70,57,42';
const RED = '179,56,46';

const LAND = [
  // left headland carrying the lighthouse
  [
    [0, 0.2], [0.055, 0.25], [0.1, 0.31], [0.08, 0.375], [0.06, 0.43], [0, 0.45],
  ],
  // right landmass: Kestrel Point
  [
    [1, 0.1], [0.93, 0.15], [0.875, 0.23], [0.855, 0.31], [0.88, 0.38], [1, 0.42],
  ],
];

const SOUNDINGS = [
  { x: 0.18, y: 0.42, v: '14' }, { x: 0.25, y: 0.55, v: '21' },
  { x: 0.115, y: 0.62, v: '7', dry: true }, { x: 0.3, y: 0.345, v: '26' },
  { x: 0.445, y: 0.3, v: '17' }, { x: 0.62, y: 0.245, v: '29' },
  { x: 0.7, y: 0.36, v: '22' }, { x: 0.76, y: 0.22, v: '31' },
  { x: 0.86, y: 0.445, v: '18' }, { x: 0.62, y: 0.53, v: '27' },
  { x: 0.885, y: 0.7, v: '15' }, { x: 0.5, y: 0.625, v: '12' },
  { x: 0.345, y: 0.68, v: '19' }, { x: 0.555, y: 0.725, v: '24' },
  { x: 0.235, y: 0.36, v: '23' }, { x: 0.885, y: 0.525, v: '33' },
];

function drawLand(u) {
  LAND.forEach((poly) => {
    let cx = 0;
    let cy = 0;
    poly.forEach(([x, y]) => {
      cx += x * W;
      cy += y * H;
    });
    cx /= poly.length;
    cy /= poly.length;
    const pts = poly.map(([x, y]) => [x * W, y * H]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#d9c49a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(' + INK + ',0.9)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // engraved hachures, ticked toward the sea
    ctx.strokeStyle = 'rgba(' + INK + ',0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const el = Math.hypot(ex, ey) || 1;
      const steps = Math.max(2, Math.floor(el / (13 * u)));
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        const qx = a[0] + ex * t;
        const qy = a[1] + ey * t;
        let nx = -ey / el;
        let ny = ex / el;
        if (nx * (qx - cx) + ny * (qy - cy) < 0) {
          nx = -nx;
          ny = -ny;
        }
        const hl = (7 + 4 * Math.sin(t * Math.PI)) * u;
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(qx + nx * hl, qy + ny * hl);
        ctx.stroke();
      }
    }
  });
}

function drawRose(u) {
  const cx = W * ROSE.x;
  const cy = H * ROSE.y;
  const r = W * ROSE.r;
  ctx.strokeStyle = 'rgba(' + INK + ',0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 360; a += 10) {
    const rad = (a * Math.PI) / 180;
    const len = a % 90 === 0 ? 14 * u : a % 30 === 0 ? 10 * u : 5 * u;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r);
    ctx.lineTo(cx + Math.cos(rad) * (r - len), cy + Math.sin(rad) * (r - len));
    ctx.stroke();
  }
  // eight-point star, each arm half filled
  for (let k = 0; k < 8; k++) {
    const ang = (k * 45 - 90) * (Math.PI / 180);
    const long = k % 2 === 0 ? r * 0.9 : r * 0.52;
    const tipX = cx + Math.cos(ang) * long;
    const tipY = cy + Math.sin(ang) * long;
    const wx = Math.cos(ang + Math.PI / 2) * r * 0.09;
    const wy = Math.sin(ang + Math.PI / 2) * r * 0.09;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(cx + wx, cy + wy);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(' + INK + ',0.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(cx - wx, cy - wy);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(230,217,186,0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(' + INK + ',0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(' + INK + ',0.85)';
  ctx.font = 'italic 600 ' + Math.round(15 * u) + 'px Lora, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].forEach(([ch, dx, dy]) => {
    ctx.fillText(ch, cx + dx * (r + 15 * u), cy + dy * (r + 15 * u));
  });
  ctx.textBaseline = 'alphabetic';
}

function drawFurniture(u) {
  // graticule
  ctx.strokeStyle = 'rgba(' + INK + ',0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo((W * i) / 7, 0);
    ctx.lineTo((W * i) / 7, H);
    ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (H * i) / 4);
    ctx.lineTo(W, (H * i) / 4);
    ctx.stroke();
  }
  // rhumb lines from the rose
  const cx = W * ROSE.x;
  const cy = H * ROSE.y;
  ctx.strokeStyle = 'rgba(' + INK + ',0.06)';
  for (let k = 0; k < 16; k++) {
    const ang = (k * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * W, cy + Math.sin(ang) * W);
    ctx.stroke();
  }
  // double border with ticks
  ctx.strokeStyle = 'rgba(' + INK + ',0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14 * u, 14 * u, W - 28 * u, H - 28 * u);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(' + INK + ',0.35)';
  ctx.strokeRect(24 * u, 24 * u, W - 48 * u, H - 48 * u);
  ctx.strokeStyle = 'rgba(' + INK + ',0.4)';
  for (let x = 24 * u; x < W - 24 * u; x += W * 0.05) {
    ctx.beginPath();
    ctx.moveTo(x, 14 * u);
    ctx.lineTo(x, 24 * u);
    ctx.moveTo(x, H - 14 * u);
    ctx.lineTo(x, H - 24 * u);
    ctx.stroke();
  }
  for (let y = 24 * u; y < H - 24 * u; y += H * 0.1) {
    ctx.beginPath();
    ctx.moveTo(14 * u, y);
    ctx.lineTo(24 * u, y);
    ctx.moveTo(W - 14 * u, y);
    ctx.lineTo(W - 24 * u, y);
    ctx.stroke();
  }
  // sea name
  ctx.fillStyle = 'rgba(' + INK + ',0.5)';
  ctx.font = 'italic 400 ' + Math.round(21 * u) + 'px Lora, serif';
  ctx.save();
  ctx.translate(W * 0.3, H * 0.53);
  ctx.rotate(-0.03);
  ctx.fillText('The  Narrow  Sea', 0, 0);
  ctx.restore();
}

function drawMarks(u) {
  const ox = W * BEARINGS[0].ox;
  const oy = H * BEARINGS[0].oy;
  // lighthouse tower with rays
  ctx.fillStyle = '#3f3222';
  ctx.beginPath();
  ctx.moveTo(ox - 6 * u, oy + 14 * u);
  ctx.lineTo(ox - 3.5 * u, oy - 20 * u);
  ctx.lineTo(ox + 3.5 * u, oy - 20 * u);
  ctx.lineTo(ox + 6 * u, oy + 14 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e6d9ba';
  ctx.fillRect(ox - 4 * u, oy - 12 * u, 8 * u, 4 * u);
  ctx.fillRect(ox - 4 * u, oy - 2 * u, 8 * u, 4 * u);
  ctx.fillStyle = '#3f3222';
  ctx.fillRect(ox - 5 * u, oy - 27 * u, 10 * u, 7 * u);
  ctx.strokeStyle = 'rgba(' + INK + ',0.8)';
  ctx.lineWidth = 1.2;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(ox + k * 10 * u, oy - 24 * u);
    ctx.lineTo(ox + k * 22 * u, oy - 30 * u);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(' + INK + ',0.9)';
  ctx.font = 'italic 600 ' + Math.round(13 * u) + 'px Lora, serif';
  ctx.textAlign = 'left';
  ctx.fillText('St. Alder Lt.', ox + 16 * u, oy + 30 * u);

  // Kestrel Point mark
  const kx = W * 0.855;
  const ky = H * 0.31;
  ctx.fillStyle = '#3f3222';
  ctx.beginPath();
  ctx.moveTo(kx, ky - 16 * u);
  ctx.lineTo(kx + 5 * u, ky);
  ctx.lineTo(kx - 5 * u, ky);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(' + INK + ',0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('Kestrel Pt.', W * 0.905, H * 0.428);

  // Gannet Island
  const ix = W * BEARINGS[2].ox;
  const iy = H * BEARINGS[2].oy;
  ctx.beginPath();
  ctx.ellipse(ix, iy, W * 0.045, H * 0.026, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d3bd8e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(' + INK + ',0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(' + INK + ',0.45)';
  ctx.lineWidth = 1;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 9) {
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * W * 0.045, iy + Math.sin(a) * H * 0.026);
    ctx.lineTo(ix + Math.cos(a) * W * 0.055, iy + Math.sin(a) * H * 0.036);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(' + INK + ',0.9)';
  ctx.textAlign = 'center';
  ctx.fillText('Gannet I.', ix, iy + H * 0.058);

  // a wreck mark in the open sea
  const wx = W * 0.3;
  const wy = H * 0.47;
  ctx.strokeStyle = 'rgba(' + INK + ',0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(wx - 5 * u, wy - 5 * u);
  ctx.lineTo(wx + 5 * u, wy + 5 * u);
  ctx.moveTo(wx + 5 * u, wy - 5 * u);
  ctx.lineTo(wx - 5 * u, wy + 5 * u);
  ctx.stroke();
  ctx.fillStyle = 'rgba(' + INK + ',0.55)';
  ctx.font = 'italic 400 ' + Math.round(11 * u) + 'px Lora, serif';
  ctx.fillText('Wk', wx + 14 * u, wy + 4 * u);
}

function drawTrack(u) {
  // the ship's dotted dead-reckoning track, running in toward the fix
  const x0 = W * 0.14;
  const y0 = H * 0.7;
  const cxp = W * 0.3;
  const cyp = H * 0.55;
  const x1 = W * 0.505;
  const y1 = H * 0.475;
  ctx.fillStyle = 'rgba(' + INK + ',0.35)';
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = lerpN(x0, cxp, t);
    const b = lerpN(cxp, x1, t);
    const px = lerpN(a, b, t);
    const a2 = lerpN(y0, cyp, t);
    const b2 = lerpN(cyp, y1, t);
    const py = lerpN(a2, b2, t);
    ctx.beginPath();
    ctx.arc(px, py, 1.3 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}
const lerpN = (a, b, t) => a + (b - a) * t;

function drawSoundings(p, u) {
  ctx.font = 'italic 400 ' + Math.round(14 * u) + 'px Lora, serif';
  ctx.textAlign = 'center';
  SOUNDINGS.forEach((s, i) => {
    const ghost = 0.48;
    const inked = smooth(SOUNDINGS_FADE[0] + i * 0.006, SOUNDINGS_FADE[1] + i * 0.006, p);
    const alpha = ghost + (0.92 - ghost) * inked;
    ctx.fillStyle = 'rgba(' + INK + ',' + alpha.toFixed(3) + ')';
    ctx.fillText(s.v, s.x * W, s.y * H);
    if (s.dry) {
      ctx.strokeStyle = 'rgba(' + INK + ',' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x * W - 6 * u, s.y * H + 3 * u);
      ctx.lineTo(s.x * W + 6 * u, s.y * H + 3 * u);
      ctx.stroke();
    }
  });
}

function lineFrom(origin, dir) {
  return { ox: origin.x, oy: origin.y, dx: dir.x, dy: dir.y };
}
function intersect(l1, l2) {
  const det = l1.dx * l2.dy - l1.dy * l2.dx;
  if (Math.abs(det) < 1e-6) return null;
  const t = ((l2.ox - l1.ox) * l2.dy - (l2.oy - l1.oy) * l2.dx) / det;
  return { x: l1.ox + l1.dx * t, y: l1.oy + l1.dy * t };
}

function paperHalo(text, x, y, align, u) {
  const w = ctx.measureText(text).width;
  const ox = align === 'right' ? -w : align === 'center' ? -w / 2 : 0;
  ctx.fillStyle = 'rgba(230,217,186,0.92)';
  ctx.fillRect(x + ox - 6 * u, y - 15 * u, w + 12 * u, 21 * u);
}

function drawBearings(p, u) {
  const lines = [];
  BEARINGS.forEach((b) => {
    const origin = { x: b.ox * W, y: b.oy * H };
    const ang = smooth(b.win[0], b.win[1], p);
    const grow = smooth(b.grow[0], b.grow[1], p);
    if (grow <= 0.01) {
      lines.push(null);
      return;
    }
    const rot = b.rot0 * (1 - ang);
    const rad = ((b.deg + (rot * 180) / Math.PI) * Math.PI) / 180;
    const rx = Math.sin(rad);
    const ry = -Math.cos(rad);
    lines.push(lineFrom(origin, { x: rx, y: ry }));

    // the bearing is ruled outward from its mark, then swings onto its bearing
    const reach = 2400 * grow;
    const x0 = origin.x - rx * 26 * u * grow;
    const y0 = origin.y - ry * 26 * u * grow;
    const x1 = origin.x + rx * reach;
    const y1 = origin.y + ry * reach;
    const inkMix = smooth(0.72, 0.97, ang);
    const labelFade = smooth(b.grow[0], b.grow[0] + 0.04, p);

    // soft red sweep glow while this bearing is the one being taken
    if (ang < 0.985) {
      ctx.strokeStyle = 'rgba(' + RED + ',' + (0.3 * (1 - ang)).toFixed(3) + ')';
      ctx.lineWidth = 15 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    // bright red while it swings, a heavier inked line once it settles
    if (inkMix < 0.985) {
      ctx.strokeStyle = 'rgba(' + RED + ',' + (0.96 * (1 - inkMix)).toFixed(3) + ')';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    if (inkMix > 0.015) {
      ctx.strokeStyle = 'rgba(' + INK + ',' + (0.88 * inkMix).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    // bearing label beside the origin, red while swinging and inked when settled
    const labelDeg = (((b.nom + (rot * 180) / Math.PI) % 360) + 360) % 360;
    const label = String(Math.round(labelDeg)).padStart(3, '0') + '\u00B0';
    const lx = origin.x + rx * 66 * u + ry * 20 * u;
    const ly = origin.y + ry * 66 * u - rx * 20 * u + 4 * u;
    ctx.font = '600 ' + Math.round(15 * u) + 'px Inter, sans-serif';
    ctx.textAlign = 'center';
    const la = labelFade * (0.65 + 0.35 * inkMix);
    if (la > 0.02) {
      paperHalo(label, lx, ly, 'center', u);
      ctx.fillStyle =
        'rgba(' + (inkMix > 0.5 ? INK : RED) + ',' + la.toFixed(3) + ')';
      ctx.fillText(label, lx, ly);
    }
  });

  // the cocked hat
  const hat = smooth(HAT_FADE[0], HAT_FADE[1], p);
  if (hat > 0.01 && lines[0] && lines[1] && lines[2]) {
    const A = intersect(lines[0], lines[1]);
    const B = intersect(lines[1], lines[2]);
    const C = intersect(lines[2], lines[0]);
    if (A && B && C) {
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(' + RED + ',' + (0.5 * hat).toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(' + RED + ',' + (0.95 * hat).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const gx = (A.x + B.x + C.x) / 3;
      const gy = (A.y + B.y + C.y) / 3;
      // both labels sit clear of the ruled lines, on a paper halo
      ctx.font = 'italic 600 ' + Math.round(15 * u) + 'px Lora, serif';
      ctx.textAlign = 'right';
      paperHalo('cocked hat', gx - 38 * u, gy + 48 * u, 'right', u);
      ctx.fillStyle = 'rgba(' + RED + ',' + (0.9 * hat).toFixed(3) + ')';
      ctx.fillText('cocked hat', gx - 38 * u, gy + 48 * u);
      ctx.font = '600 ' + Math.round(13 * u) + 'px Inter, sans-serif';
      paperHalo('FIX 10:42', gx - 38 * u, gy + 70 * u, 'right', u);
      ctx.fillStyle = 'rgba(' + INK + ',' + (0.9 * hat).toFixed(3) + ')';
      ctx.fillText('FIX 10:42', gx - 38 * u, gy + 70 * u);
      drawFlag(gx, gy, p, u, hat);
    }
  }
}

function drawFlag(gx, gy, p, u, hat) {
  const dp = easeOutCubic(smooth(FLAG_DROP[0], FLAG_DROP[1], p));
  const poleTop = gy - 54 * u - (1 - dp) * 80 * u;
  ctx.strokeStyle = '#33261a';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(gx, poleTop);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, poleTop);
  ctx.lineTo(gx + 34 * u, poleTop + 8 * u);
  ctx.lineTo(gx, poleTop + 16 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(179,56,46,' + (0.25 + 0.75 * hat).toFixed(3) + ')';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,24,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (dp > 0.9) {
    ctx.beginPath();
    ctx.ellipse(gx, gy + 2 * u, 11 * u, 3.2 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(' + INK + ',0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, gy, 4.5 * u, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(' + RED + ',0.95)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function drawRule(p, u) {
  // brass parallel rule resting at the lower edge
  const rx = W * 0.862;
  const ry = H * 0.885;
  const len = W * 0.115;
  const swing = smooth(0.32, 0.58, p);
  const brass = ctx.createLinearGradient(rx, ry - 8 * u, rx, ry + 8 * u);
  brass.addColorStop(0, '#dfc078');
  brass.addColorStop(0.5, '#c8a04e');
  brass.addColorStop(1, '#8a6a2a');
  ctx.save();
  ctx.translate(rx + len, ry);
  ctx.rotate((-6 - 9 * swing) * (Math.PI / 180));
  ctx.beginPath();
  ctx.roundRect(-len, -7 * u, len, 14 * u, 4 * u);
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = '#6a5122';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(rx, ry - 7 * u, len, 14 * u, 4 * u);
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = '#6a5122';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + len, ry, 3.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#6a5122';
  ctx.fill();
}

function draw(p) {
  const u = Math.min(W / 1280, H / 720);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#e6d9ba';
  ctx.fillRect(0, 0, W, H);
  // a faint warm wash toward the edges of the plate
  const wash = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  wash.addColorStop(0, 'rgba(180,150,100,0)');
  wash.addColorStop(1, 'rgba(150,118,70,0.22)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  drawFurniture(u);
  drawLand(u);
  drawRose(u);
  drawTrack(u);
  drawMarks(u);
  drawSoundings(p, u);
  drawBearings(p, u);
  drawRule(p, u);
}

function updateDom(p) {
  const alphas = [
    1 - smooth(0.24, 0.34, p),
    smooth(0.36, 0.46, p) * (1 - smooth(0.6, 0.7, p)),
    smooth(0.72, 0.82, p),
  ];
  chapters.forEach((el, i) => {
    el.style.opacity = alphas[i].toFixed(3);
    el.style.visibility = alphas[i] > 0.02 ? 'visible' : 'hidden';
  });
  const pct = String(Math.round(p * 100)).padStart(3, '0');
  if (readout.textContent !== pct) readout.textContent = pct;
}

function frame() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? clamp01(window.scrollY / max) : 0;
  draw(p);
  updateDom(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
