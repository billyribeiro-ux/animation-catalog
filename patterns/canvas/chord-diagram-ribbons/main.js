/**
 * Chord diagram with breathing ribbons and travelling pulses.
 *
 * Eight regional nodes sit on a circle; every pair carries a traffic value that
 * swells and drains on a beat. Each ribbon is the classic chord shape — two arcs
 * along the rim joined by two quadratics whose control point is the centre — so
 * its ends thicken with traffic while its waist pinches toward the middle. Pulses
 * ride the quadratic of each busy lane in both directions, node arcs breathe, and
 * a centre disk totals the throughput.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_NAMES = ['Frankfurt', 'London', 'Virginia', 'Oregon', 'São Paulo', 'Singapore', 'Tokyo', 'Sydney'];
const NODE_COLORS = ['#6fd3ff', '#ffc46b', '#8fb8ff', '#7de0c3', '#c39bff', '#ff9d76', '#9fd97d', '#f26d8a'];
const CYCLE_BEAT = 7; // seconds of the traffic cycle
const PULSE_SPEED = 0.09; // fraction of a ribbon crossed per second at low traffic
const TB_FACTOR = 0.31; // display Tb/s per unit of traffic
// ----------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const nodeRgb = NODE_COLORS.map(hex);

const NN = NODE_NAMES.length;
const nodeWeight = NODE_NAMES.map(() => 0.6 + rnd() * 0.7);
const pairs = [];
for (let i = 0; i < NN; i++) {
  for (let j = i + 1; j < NN; j++) {
    const rgb = [
      Math.round((nodeRgb[i][0] + nodeRgb[j][0]) / 2),
      Math.round((nodeRgb[i][1] + nodeRgb[j][1]) / 2),
      Math.round((nodeRgb[i][2] + nodeRgb[j][2]) / 2),
    ];
    pairs.push({ i, j, base: 0.18 + rnd() * 0.82 * Math.min(1, (nodeWeight[i] + nodeWeight[j]) / 1.6), phase: rnd() * TWO_PI, off: rnd(), off2: rnd(), rgb });
  }
}
pairs.sort((a, b) => a.base - b.base);
const vMax = Math.max(...pairs.map((p) => p.base));

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let cy = 0;
let R = 0;
let glowDot = null;
let vignette = null;
const totals = new Float64Array(NN);

function makeGlow() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(210, 235, 255, 0.9)');
  grad.addColorStop(0.35, 'rgba(180, 220, 255, 0.35)');
  grad.addColorStop(1, 'rgba(180, 220, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function makeVignette() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 72, 34, 128, 72, 152);
  grad.addColorStop(0, 'rgba(3, 8, 18, 0)');
  grad.addColorStop(1, 'rgba(3, 8, 18, 0.62)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 144);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  cx = width >= 920 ? width * 0.63 : width * 0.5;
  cy = height * 0.53;
  R = Math.max(140, Math.min(248, Math.min(width, height) * 0.3));
  glowDot = makeGlow();
  vignette = makeVignette();
}

function nodeAngle(i) {
  return -Math.PI / 2 + (i * TWO_PI) / NN;
}

function pairValue(pair, t) {
  const beat = 0.5 + 0.5 * Math.sin(TWO_PI * (t / CYCLE_BEAT) + pair.phase);
  return pair.base * (0.35 + 0.65 * beat);
}

function render(now) {
  const t = now / 1000;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(150, 190, 230, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.55, 0, TWO_PI);
  ctx.arc(cx, cy, R * 0.8, 0, TWO_PI);
  ctx.stroke();

  // traffic values and node totals
  totals.fill(0);
  const dn = new Float64Array(pairs.length);
  for (let k = 0; k < pairs.length; k++) {
    dn[k] = pairValue(pairs[k], t) / vMax;
    totals[pairs[k].i] += dn[k];
    totals[pairs[k].j] += dn[k];
  }

  // ribbons, weakest first so strong lanes land on top
  for (let k = 0; k < pairs.length; k++) {
    const pair = pairs[k];
    const v = dn[k];
    const ai = nodeAngle(pair.i);
    const aj = nodeAngle(pair.j);
    const d = 0.01 + 0.055 * v;
    const [r, g, b] = pair.rgb;
    const alpha = 0.1 + 0.32 * v;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ai - d) * R, cy + Math.sin(ai - d) * R);
    ctx.quadraticCurveTo(cx, cy, cx + Math.cos(aj - d) * R, cy + Math.sin(aj - d) * R);
    ctx.arc(cx, cy, R, aj - d, aj + d);
    ctx.quadraticCurveTo(cx, cy, cx + Math.cos(ai + d) * R, cy + Math.sin(ai + d) * R);
    ctx.arc(cx, cy, R, ai + d, ai - d, true);
    ctx.closePath();
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha + 0.14).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // pulses along the busiest lanes
  for (let k = 0; k < pairs.length; k++) {
    const pair = pairs[k];
    const v = dn[k];
    if (v < 0.38) continue;
    const ai = nodeAngle(pair.i);
    const aj = nodeAngle(pair.j);
    const p0x = cx + Math.cos(ai) * R;
    const p0y = cy + Math.sin(ai) * R;
    const p1x = cx + Math.cos(aj) * R;
    const p1y = cy + Math.sin(aj) * R;
    const speed = PULSE_SPEED * (0.7 + v);
    const size = (14 + 14 * v) * unit;
    for (let dir = 0; dir < 2; dir++) {
      const sRaw = (t * speed + (dir === 0 ? pair.off : pair.off2)) % 1;
      const s = dir === 0 ? sRaw : 1 - sRaw;
      const u = 1 - s;
      const px = u * u * p0x + 2 * u * s * cx + s * s * p1x;
      const py = u * u * p0y + 2 * u * s * cy + s * s * p1y;
      ctx.globalAlpha = 0.35 + 0.5 * v;
      ctx.drawImage(glowDot, px - size / 2, py - size / 2, size, size);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath();
      ctx.arc(px, py, 2 * unit, 0, TWO_PI);
      ctx.fill();
    }
  }

  // node arcs and labels
  ctx.textBaseline = 'middle';
  for (let i = 0; i < NN; i++) {
    const ai = nodeAngle(i);
    const slotHalf = TWO_PI / NN / 2;
    const half = slotHalf * (0.62 + 0.16 * Math.sin(t * 0.5 + i * 1.3)) - 0.03;
    ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 1.2 + i);
    ctx.strokeStyle = NODE_COLORS[i];
    ctx.lineWidth = 10 * unit;
    ctx.beginPath();
    ctx.arc(cx, cy, R, ai - half, ai + half);
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 2.5 * unit;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 9 * unit, ai - half, ai + half);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const lx = cx + Math.cos(ai) * (R + 26 * unit);
    const ly = cy + Math.sin(ai) * (R + 26 * unit);
    const cosA = Math.cos(ai);
    const sinA = Math.sin(ai);
    ctx.textAlign = cosA > 0.35 ? 'left' : cosA < -0.35 ? 'right' : 'center';
    ctx.fillStyle = '#dfe8f4';
    ctx.font = `600 ${Math.round(12.5 * unit)}px 'Inter Var'`;
    ctx.fillText(NODE_NAMES[i], lx, ly);
    ctx.fillStyle = 'rgba(223, 232, 244, 0.55)';
    ctx.font = `500 ${Math.round(10.5 * unit)}px 'Inter Var'`;
    ctx.fillText(`${(totals[i] * TB_FACTOR).toFixed(2)} Tb/s`, lx, ly + 16 * unit);
  }

  // centre readout disk
  const diskR = Math.min(R * 0.52, 84 * unit);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#0d1a2e';
  ctx.beginPath();
  ctx.arc(cx, cy, diskR, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const totalTb = totals.reduce((a, b) => a + b, 0) * TB_FACTOR;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf4ff';
  ctx.font = `600 ${Math.round(30 * unit)}px 'Inter Var'`;
  ctx.fillText(totalTb.toFixed(1), cx, cy - 4 * unit);
  ctx.font = `500 ${Math.round(12 * unit)}px 'Inter Var'`;
  ctx.fillStyle = 'rgba(234, 244, 255, 0.6)';
  ctx.fillText('Tb/s in flight', cx, cy + 16 * unit);
  ctx.font = `600 ${Math.round(9.5 * unit)}px 'Inter Var'`;
  ctx.fillStyle = 'rgba(234, 244, 255, 0.38)';
  ctx.fillText('B A C K B O N E', cx, cy + 36 * unit);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';

  ctx.drawImage(vignette, 0, 0, 256, 144, 0, 0, width, height);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 30px "Inter Var"'),
    document.fonts.load('600 12.5px "Inter Var"'),
    document.fonts.load('500 10.5px "Inter Var"'),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
