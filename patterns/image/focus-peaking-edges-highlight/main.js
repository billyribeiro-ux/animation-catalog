/**
 * Focus-peaking edges over a rack-through product shot.
 *
 * A steel watch on a grey studio sweep is painted once into three depth layers — crystal
 * and crown at the front, the dial in the middle, the engraved caseback and the upper
 * bracelet at the back — each with its own red "peaking" edge layer. Scroll moves the focal
 * plane through that depth: each layer is blurred by how far it sits from the plane, and its
 * red edges fade in only while it is truly sharp, so the patch of red travels front → middle
 * → back exactly with the focus. Every drawn thing is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WATCH = { x: 0.65, y: 0.545, r: 0.255 }; // case centre and radius, viewport fractions
const TK = 0.93; // vertical squash of the tilted face (ry = rx * TK)
const DEPTH = 2; // far layer sits at z = 2, dial z = 1, crystal z = 0
const PEAK_WIDTH = 0.52; // gaussian width of the focal plane, in z units
const MAX_BLUR = 8.5; // px of blur at full defocus
const DIST0 = 24.5; // chip distance in cm at the front stop
const DIST_STEP = 6.5; // cm added per unit of focal f
const TRACK_VH = 620; // height of the scroll track, vh
// ---------------------------------------------------------------------------------------------

const RED = '#ff2038';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const focalEl = document.querySelector('[data-focal]');
const planeEl = document.querySelector('[data-plane]');
const peakEl = document.querySelector('[data-peak]');

let W = 2;
let H = 2;
let DPR = 1;
let bg = null;
let color = [];
let red = [];

function resize() {
  W = Math.max(8, canvas.clientWidth);
  H = Math.max(8, canvas.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  build();
}

function makeLayer() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const x = c.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, x];
}

function geo() {
  return { cx: WATCH.x * W, cy: WATCH.y * H, R: WATCH.r * W };
}

function arcText(c, text, x, y, rad, a0, a1, fillStyle, size) {
  c.save();
  c.fillStyle = fillStyle;
  c.font = `600 ${size}px Inter, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const ry = rad * 0.9;
  const total = a1 - a0;
  for (let i = 0; i < text.length; i++) {
    const a = a0 + (total * i) / (text.length - 1);
    c.save();
    c.translate(x + Math.cos(a) * rad, y + Math.sin(a) * ry);
    c.rotate(a + Math.PI / 2);
    c.fillText(text[i], 0, 0);
    c.restore();
  }
  c.restore();
}

function paintBg(c) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#dbdddf');
  g.addColorStop(0.55, '#d3d5d7');
  g.addColorStop(0.8, '#c6c9cb');
  g.addColorStop(1, '#bbbec1');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const { cx, cy, R } = geo();
  const sh = c.createRadialGradient(cx, cy + R * 0.98, R * 0.2, cx, cy + R * 0.98, R * 1.25);
  sh.addColorStop(0, 'rgba(22, 24, 26, 0.40)');
  sh.addColorStop(1, 'rgba(22, 24, 26, 0)');
  c.fillStyle = sh;
  c.beginPath();
  c.ellipse(cx, cy + R * 0.98, R * 1.25, R * 0.22, 0, 0, Math.PI * 2);
  c.fill();
  const v = c.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.85);
  v.addColorStop(0, 'rgba(20, 22, 24, 0)');
  v.addColorStop(1, 'rgba(20, 22, 24, 0.14)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

// --- z = 2: engraved caseback crescent + upper bracelet going behind --------------------------
function paintFar(c, r) {
  const { cx, cy, R } = geo();
  const topY = cy - R * 0.2;
  // upper bracelet stub, curving away behind the case
  c.fillStyle = '#565b62';
  c.beginPath();
  c.moveTo(cx - R * 0.4, cy - R * 0.8);
  c.quadraticCurveTo(cx - R * 0.34, cy - R * 1.02, cx - R * 0.3, cy - R * 1.1);
  c.lineTo(cx + R * 0.3, cy - R * 1.12);
  c.quadraticCurveTo(cx + R * 0.36, cy - R * 1.0, cx + R * 0.42, cy - R * 0.78);
  c.closePath();
  c.fill();
  c.strokeStyle = '#3d4249';
  c.lineWidth = 2;
  c.stroke();
  const seams = [cy - R * 0.92, cy - R * 1.0, cy - R * 1.06];
  const widths = [0.395, 0.36, 0.335];
  for (let i = 0; i < seams.length; i++) {
    const half = R * widths[i];
    c.strokeStyle = '#3a3f45';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - half, seams[i]);
    c.lineTo(cx + half, seams[i]);
    c.stroke();
    r.strokeStyle = RED;
    r.lineWidth = 2.6;
    r.beginPath();
    r.moveTo(cx - half, seams[i]);
    r.lineTo(cx + half, seams[i]);
    r.stroke();
  }
  // the caseback itself: only its top crescent escapes the case in front of it
  const g = c.createLinearGradient(cx, topY - R, cx, topY + R);
  g.addColorStop(0, '#9aa1a8');
  g.addColorStop(0.5, '#7e858c');
  g.addColorStop(1, '#6a7078');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, topY, R * 0.99, R * 0.9, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#5a6067';
  c.lineWidth = 1.5;
  c.stroke();
  r.strokeStyle = RED;
  r.lineWidth = 2.2;
  r.beginPath();
  r.ellipse(cx, topY, R * 0.99, R * 0.9, 0, 0, Math.PI * 2);
  r.stroke();
  c.strokeStyle = '#4b5158';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(cx, topY, R * 0.93, R * 0.93 * 0.9, 0, Math.PI * 1.1, Math.PI * 1.9);
  c.stroke();
  r.strokeStyle = RED;
  r.lineWidth = 2.4;
  r.beginPath();
  r.ellipse(cx, topY, R * 0.93, R * 0.93 * 0.9, 0, Math.PI * 1.1, Math.PI * 1.9);
  r.stroke();
  arcText(c, 'MERIDIAN WATCH CO · SWISS MADE · 36 MM', cx, topY, R * 0.87, Math.PI * 1.12, Math.PI * 1.88, '#3f454c', 10);
}

// --- z = 1: bezel, dial, indices, hands --------------------------------------------------------
function paintMid(c, r) {
  const { cx, cy, R } = geo();
  const dialR = R * 0.76;
  c.save();
  c.translate(cx, cy);
  c.scale(1, TK);
  r.save();
  r.translate(cx, cy);
  r.scale(1, TK);
  // bezel ring
  const bo = c.createLinearGradient(-R, -R, R, R);
  bo.addColorStop(0, '#e9ecee');
  bo.addColorStop(0.45, '#b6bcc2');
  bo.addColorStop(0.75, '#8d939a');
  bo.addColorStop(1, '#a9afb6');
  c.beginPath();
  c.arc(0, 0, R * 0.965, 0, Math.PI * 2);
  c.moveTo(dialR, 0);
  c.arc(0, 0, dialR, 0, Math.PI * 2);
  c.fillStyle = bo;
  c.fill('evenodd');
  c.strokeStyle = '#7d838a';
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, 0, R * 0.965, 0, Math.PI * 2);
  c.stroke();
  // bezel ticks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const len = i % 6 === 0 ? R * 0.055 : R * 0.03;
    const c0 = Math.cos(a);
    const s0 = Math.sin(a);
    c.strokeStyle = '#454b52';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(c0 * R * 0.875, s0 * R * 0.875);
    c.lineTo(c0 * (R * 0.875 + len), s0 * (R * 0.875 + len));
    c.stroke();
    r.strokeStyle = RED;
    r.lineWidth = 2;
    r.beginPath();
    r.moveTo(c0 * R * 0.875, s0 * R * 0.875);
    r.lineTo(c0 * (R * 0.875 + len), s0 * (R * 0.875 + len));
    r.stroke();
  }
  // dial
  const dg = c.createRadialGradient(0, -dialR * 0.2, dialR * 0.1, 0, 0, dialR);
  dg.addColorStop(0, '#1c2025');
  dg.addColorStop(1, '#0e1114');
  c.fillStyle = dg;
  c.beginPath();
  c.arc(0, 0, dialR, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#3c4249';
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    c.strokeStyle = 'rgba(205, 212, 220, 0.045)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(Math.cos(a) * dialR * 0.16, Math.sin(a) * dialR * 0.16);
    c.lineTo(Math.cos(a) * dialR * 0.78, Math.sin(a) * dialR * 0.78);
    c.stroke();
  }
  // minute track
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const len = dialR * (i % 5 === 0 ? 0.11 : 0.07);
    const c0 = Math.cos(a);
    const s0 = Math.sin(a);
    c.strokeStyle = '#c6ccd3';
    c.lineWidth = i % 5 === 0 ? 2.2 : 1.4;
    c.beginPath();
    c.moveTo(c0 * dialR * 0.84, s0 * dialR * 0.84);
    c.lineTo(c0 * (dialR * 0.84 + len), s0 * (dialR * 0.84 + len));
    c.stroke();
    r.strokeStyle = RED;
    r.lineWidth = i % 5 === 0 ? 3 : 2.2;
    r.beginPath();
    r.moveTo(c0 * dialR * 0.84, s0 * dialR * 0.84);
    r.lineTo(c0 * (dialR * 0.84 + len), s0 * (dialR * 0.84 + len));
    r.stroke();
  }
  // applied indices
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const offs = h === 0 ? [-0.034, 0.034] : [0];
    for (const off of offs) {
      c.save();
      c.rotate(a);
      c.translate(off * dialR, 0);
      c.fillStyle = '#e9edf0';
      c.strokeStyle = '#565c63';
      c.lineWidth = 1.4;
      c.beginPath();
      c.roundRect(-dialR * 0.024, -dialR * 0.78, dialR * 0.048, dialR * 0.2, 2);
      c.fill();
      c.stroke();
      c.restore();
      r.save();
      r.rotate(a);
      r.translate(off * dialR, 0);
      r.fillStyle = RED;
      r.beginPath();
      r.roundRect(-dialR * 0.024, -dialR * 0.78, dialR * 0.048, dialR * 0.2, 2);
      r.fill();
      r.restore();
    }
  }
  // dial printing
  try {
    c.letterSpacing = '4px';
    r.letterSpacing = '4px';
  } catch (err) {
    /* letterSpacing is cosmetic */
  }
  c.font = '600 21px Inter, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#d9dee3';
  c.fillText('MERIDIAN', 0, -dialR * 0.42);
  r.font = '600 21px Inter, sans-serif';
  r.textAlign = 'center';
  r.textBaseline = 'middle';
  r.fillStyle = RED;
  r.fillText('MERIDIAN', 0, -dialR * 0.42);
  c.font = '500 11px Inter, sans-serif';
  try {
    c.letterSpacing = '3px';
    r.letterSpacing = '3px';
  } catch (err) {
    /* cosmetic */
  }
  c.fillStyle = '#8e979f';
  c.fillText('AUTOMATIC', 0, -dialR * 0.26);
  r.fillStyle = RED;
  r.fillText('AUTOMATIC', 0, -dialR * 0.26);
  try {
    c.letterSpacing = '0px';
    r.letterSpacing = '0px';
  } catch (err) {
    /* cosmetic */
  }
  // hands at 10:09:36
  const hourA = ((10 + 9 / 60) / 12) * Math.PI * 2;
  const minA = (9 / 60) * Math.PI * 2;
  const secA = (36 / 60) * Math.PI * 2;
  const hand = (c2, a, len, w, fill, edge) => {
    c2.save();
    c2.rotate(a);
    c2.beginPath();
    c2.roundRect(-w / 2, -len, w, len + w * 0.9, w / 2);
    c2.fillStyle = fill;
    c2.fill();
    c2.strokeStyle = edge;
    c2.lineWidth = 1.4;
    c2.stroke();
    c2.restore();
  };
  hand(c, hourA, dialR * 0.52, 9, '#e4e9ec', '#4e545a');
  hand(c, minA, dialR * 0.76, 7, '#e4e9ec', '#4e545a');
  hand(r, hourA, dialR * 0.52, 9, RED, RED);
  hand(r, minA, dialR * 0.76, 7, RED, RED);
  c.strokeStyle = '#8fb7d6';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(Math.cos(secA) * -dialR * 0.16, Math.sin(secA) * -dialR * 0.16);
  c.lineTo(Math.cos(secA) * dialR * 0.84, Math.sin(secA) * dialR * 0.84);
  c.stroke();
  r.strokeStyle = RED;
  r.lineWidth = 3.6;
  r.beginPath();
  r.moveTo(Math.cos(secA) * -dialR * 0.16, Math.sin(secA) * -dialR * 0.16);
  r.lineTo(Math.cos(secA) * dialR * 0.84, Math.sin(secA) * dialR * 0.84);
  r.stroke();
  c.fillStyle = '#dfe4e8';
  c.beginPath();
  c.arc(0, 0, dialR * 0.075, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#8fb7d6';
  c.beginPath();
  c.arc(0, 0, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();
  r.restore();
}

// --- z = 0: case flank, polished near rim, crown, lugs, crystal glare -------------------------
function paintNear(c, r) {
  const { cx, cy, R } = geo();
  c.save();
  c.translate(cx, cy);
  c.scale(1, TK);
  const fg = c.createLinearGradient(0, -R, 0, R);
  fg.addColorStop(0, '#8f959c');
  fg.addColorStop(0.45, '#c9cdd1');
  fg.addColorStop(0.75, '#eef1f3');
  fg.addColorStop(1, '#b6bbc0');
  c.beginPath();
  c.arc(0, 0, R * 1.03, 0, Math.PI * 2);
  c.moveTo(R * 0.965, 0);
  c.arc(0, 0, R * 0.965, 0, Math.PI * 2);
  c.fillStyle = fg;
  c.fill('evenodd');
  c.strokeStyle = '#767c83';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, R * 1.03, 0, Math.PI * 2);
  c.stroke();
  // polished near rim: the front edge of the case, nearest to the lens
  c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, R * 1.005, Math.PI * 0.22, Math.PI * 0.78);
  c.stroke();
  r.save();
  r.translate(cx, cy);
  r.scale(1, TK);
  r.strokeStyle = RED;
  r.lineWidth = 3.6;
  r.beginPath();
  r.arc(0, 0, R * 1.005, Math.PI * 0.22, Math.PI * 0.78);
  r.stroke();
  r.restore();
  for (const base of [0, Math.PI]) {
    c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, R * 1.0, base - 0.22, base + 0.22);
    c.stroke();
  }
  c.restore();
  // crown at three o'clock
  const crX = cx + R * 1.03 + 14;
  const crY = cy + R * 0.02;
  const crown = (c2, fillMode) => {
    c2.save();
    c2.translate(crX, crY);
    c2.beginPath();
    c2.roundRect(-13, -27, 26, 54, 7);
    if (fillMode) {
      const cg = c2.createLinearGradient(-13, 0, 13, 0);
      cg.addColorStop(0, '#d5d9dc');
      cg.addColorStop(0.5, '#9ba1a8');
      cg.addColorStop(1, '#cfd3d6');
      c2.fillStyle = cg;
      c2.fill();
      c2.strokeStyle = '#5f656c';
      c2.lineWidth = 1.5;
      c2.stroke();
      c2.strokeStyle = '#565c63';
      c2.lineWidth = 1.8;
      for (const gx of [-7, -2.5, 2, 6.5]) {
        c2.beginPath();
        c2.moveTo(gx, -20);
        c2.lineTo(gx, 20);
        c2.stroke();
      }
    } else {
      c2.strokeStyle = RED;
      c2.lineWidth = 2.6;
      c2.stroke();
      for (const gx of [-7, -2.5, 2, 6.5]) {
        c2.beginPath();
        c2.moveTo(gx, -20);
        c2.lineTo(gx, 20);
        c2.stroke();
      }
    }
    c2.restore();
  };
  crown(c, true);
  crown(r, false);
  // bottom lugs, nearest of all
  for (const sgn of [-1, 1]) {
    const lx = cx + sgn * R * 0.52;
    const ly = cy + R * 0.8;
    c.save();
    c.translate(lx, ly);
    c.rotate(sgn * 0.35);
    c.beginPath();
    c.roundRect(-11, 0, 22, R * 0.16, 6);
    c.fillStyle = '#a7adb3';
    c.fill();
    c.strokeStyle = '#6d737a';
    c.lineWidth = 1.5;
    c.stroke();
    c.strokeStyle = '#565c63';
    c.beginPath();
    c.moveTo(-11, R * 0.08);
    c.lineTo(11, R * 0.08);
    c.stroke();
    c.restore();
    r.save();
    r.translate(lx, ly);
    r.rotate(sgn * 0.35);
    r.fillStyle = RED;
    r.beginPath();
    r.roundRect(-11, 0, 22, R * 0.16, 6);
    r.fill();
    r.restore();
  }
  // crystal glare, front-most of all
  c.save();
  c.translate(cx, cy);
  c.scale(1, TK);
  c.beginPath();
  c.arc(0, 0, R * 0.955, 0, Math.PI * 2);
  c.clip();
  c.rotate(-0.42);
  c.fillStyle = 'rgba(255, 255, 255, 0.07)';
  c.fillRect(-R * 1.5, -R * 0.16, R * 3, R * 0.1);
  c.fillStyle = 'rgba(255, 255, 255, 0.1)';
  c.fillRect(-R * 1.5, -R * 0.05, R * 3, R * 0.055);
  c.fillStyle = 'rgba(255, 255, 255, 0.2)';
  c.fillRect(-R * 1.5, -R * 0.028, R * 3, R * 0.02);
  c.restore();
}

function build() {
  const pair = makeLayer();
  bg = pair[0];
  paintBg(pair[1]);
  color = [];
  red = [];
  const painters = [paintNear, paintMid, paintFar]; // index = z
  for (let g = 0; g < 3; g++) {
    const cp = makeLayer();
    const rp = makeLayer();
    color.push(cp[0]);
    red.push(rp[0]);
    painters[g](cp[1], rp[1]);
  }
}

function draw(p) {
  const f = p * DEPTH;
  ctx.drawImage(bg, 0, 0, W, H);
  for (const g of [2, 1, 0]) {
    const sharp = Math.exp(-(((g - f) / PEAK_WIDTH) ** 2));
    const blur = (1 - sharp) * MAX_BLUR;
    ctx.filter = blur > 0.35 ? `blur(${blur.toFixed(2)}px)` : 'none';
    ctx.drawImage(color[g], 0, 0, W, H);
    ctx.filter = 'none';
    ctx.globalAlpha = Math.min(1, Math.pow(sharp, 1.15));
    ctx.drawImage(red[g], 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  focalEl.textContent = `${(DIST0 + DIST_STEP * f).toFixed(1)} CM`;
  planeEl.textContent = f < 0.5 ? 'FRONT' : f < 1.5 ? 'MIDDLE' : 'BACK';
  peakEl.textContent = f < 0.5 ? 'CRYSTAL & CROWN' : f < 1.5 ? 'DIAL' : 'CASEBACK';
}

function progress() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

let last = -1;
function frame() {
  const p = progress();
  if (p !== last) {
    last = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  resize();
  draw(last);
});
document.fonts.ready.then(() => {
  build();
  draw(last);
});
resize();
requestAnimationFrame(frame);
