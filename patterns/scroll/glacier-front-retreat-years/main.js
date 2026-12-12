/**
 * Valley glacier retreat, scrubbed by scroll.
 *
 * Scroll runs a survey from 1930 to today. The ice front interpolates along dated knots,
 * so the terminus recedes past each red survey stake, a proglacial lake widens behind the
 * old moraine dam, recessional moraines come out from under the ice, and the outwash
 * plain dries toward a mud-flat. Every pixel is a pure function of progress plus a small
 * ambient clock for the water.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const YEAR_START = 1930;  // first stop
const YEAR_SPAN = 94;     // years across the full scroll (last stop reads 2024)
const MID_STOP = 0.53;    // the mid capture lands on 1980
const LAKE_BIRTH = 1956;  // year the proglacial lake first ponds
const FRONT_KNOTS = [
  [1930, 0.3], [1950, 0.4], [1970, 0.5], [1980, 0.585],
  [1990, 0.66], [2000, 0.72], [2010, 0.78], [2024, 0.855],
];
const STAKES = [
  [1930, 0.275], [1950, 0.375], [1970, 0.475], [1990, 0.635], [2010, 0.755], [2024, 0.83],
];
const MORAINES = [
  [1935, 0.312], [1955, 0.412], [1975, 0.512], [1995, 0.672], [2015, 0.792],
];
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const yearOut = document.querySelector('[data-year]');

let W = 2;
let H = 2;
let progress = 0;
let speckles = [];
let cracks = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function lerpColor(c1, c2, f) {
  const mix = (a, b) => Math.round(a + (b - a) * f);
  return `rgb(${mix(c1[0], c2[0])},${mix(c1[1], c2[1])},${mix(c1[2], c2[2])})`;
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rnd = seeded(31);
  speckles = [];
  for (let i = 0; i < 150; i++) {
    speckles.push({ x: rnd(), y: 0.805 + rnd() * 0.185, r: 1.2 + rnd() * 2.6, c: rnd() });
  }
  cracks = [];
  for (let i = 0; i < 14; i++) {
    const pts = [[rnd(), 0.815 + rnd() * 0.16]];
    for (let k = 0; k < 3; k++) {
      const last = pts[pts.length - 1];
      pts.push([Math.min(0.99, last[0] + 0.015 + rnd() * 0.03), Math.min(0.99, last[1] + (rnd() - 0.4) * 0.05)]);
    }
    cracks.push(pts);
  }
}

function frontX(year) {
  const k = FRONT_KNOTS;
  if (year <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (year <= k[i][0]) {
      const f = (year - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * f;
    }
  }
  return k[k.length - 1][1];
}

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.34);
  sky.addColorStop(0, '#dfe9ec');
  sky.addColorStop(1, '#f1f4f3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.34);
  ctx.fillStyle = '#f1f4f3';
  ctx.fillRect(0, H * 0.3, W, H * 0.28);

  const peaks = [
    [[0.48, 0.3], [0.565, 0.115], [0.65, 0.3]],
    [[0.64, 0.3], [0.73, 0.15], [0.82, 0.3]],
    [[0.81, 0.3], [0.905, 0.19], [1.0, 0.3]],
  ];
  for (const [a, b, c] of peaks) {
    ctx.fillStyle = '#9db0bb';
    ctx.beginPath();
    ctx.moveTo(a[0] * W, a[1] * H);
    ctx.lineTo(b[0] * W, b[1] * H);
    ctx.lineTo(c[0] * W, c[1] * H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#edf3f4';
    ctx.beginPath();
    ctx.moveTo((b[0] - 0.028) * W, (b[1] + 0.055) * H);
    ctx.lineTo(b[0] * W, b[1] * H);
    ctx.lineTo((b[0] + 0.03) * W, (b[1] + 0.05) * H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(241,244,243,0.55)';
  ctx.fillRect(0, H * 0.255, W, H * 0.05);
}

function drawWalls() {
  // left wall
  ctx.fillStyle = '#8b959c';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.185);
  ctx.lineTo(W * 0.075, H * 0.225);
  ctx.lineTo(W * 0.175, H * 0.43);
  ctx.lineTo(W * 0.275, H * 0.575);
  ctx.lineTo(W * 0.275, H * 0.8);
  ctx.lineTo(0, H * 0.955);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(116,126,134,0.6)';
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of [[0.04, 0.21, 0.13, 0.47], [0.1, 0.24, 0.2, 0.55], [0.02, 0.3, 0.08, 0.62]]) {
    ctx.beginPath();
    ctx.moveTo(x1 * W, y1 * H);
    ctx.lineTo(x2 * W, y2 * H);
    ctx.stroke();
  }
  // right wall
  ctx.fillStyle = '#78838b';
  ctx.beginPath();
  ctx.moveTo(W, H * 0.03);
  ctx.lineTo(W * 0.78, H * 0.115);
  ctx.lineTo(W * 0.645, H * 0.335);
  ctx.lineTo(W * 0.6, H * 0.52);
  ctx.lineTo(W * 0.625, H * 0.8);
  ctx.lineTo(W, H * 0.875);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(95,106,115,0.7)';
  for (const [x1, y1, x2, y2] of [[0.86, 0.1, 0.78, 0.4], [0.95, 0.2, 0.86, 0.55], [0.72, 0.16, 0.68, 0.42]]) {
    ctx.beginPath();
    ctx.moveTo(x1 * W, y1 * H);
    ctx.lineTo(x2 * W, y2 * H);
    ctx.stroke();
  }
  ctx.fillStyle = '#e6eef0';
  ctx.beginPath();
  ctx.ellipse(W * 0.72, H * 0.2, 34, 13, -0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W * 0.665, H * 0.295, 22, 9, -0.25, 0, TAU);
  ctx.fill();
}

function drawMoraines(year, fx) {
  for (const [date, xm] of MORAINES) {
    if (year < date + 5 || fx <= xm + 0.035) continue;
    const x = xm * W;
    ctx.strokeStyle = '#6f6a5e';
    ctx.lineWidth = Math.max(4, H * 0.016);
    ctx.beginPath();
    ctx.moveTo(x + 0.012 * W, H * 0.585);
    ctx.quadraticCurveTo(x - 0.052 * W, H * 0.655, x + 0.012 * W, H * 0.728);
    ctx.stroke();
    ctx.strokeStyle = '#948e80';
    ctx.lineWidth = Math.max(2, H * 0.006);
    ctx.beginPath();
    ctx.moveTo(x + 0.02 * W, H * 0.592);
    ctx.quadraticCurveTo(x - 0.04 * W, H * 0.655, x + 0.02 * W, H * 0.72);
    ctx.stroke();
  }
}

function tongueGeom(fx) {
  return {
    x0: fx * W,
    topAt: (xf) => (0.6 - 0.095 * ((xf - fx) / (1 - fx))) * H,
    botAt: (xf) => (0.715 + 0.067 * ((xf - fx) / (1 - fx))) * H,
  };
}

function drawLake(year, fx, t) {
  if (year < LAKE_BIRTH) return;
  const lx = 0.345 * W;
  const rx = Math.max(lx + 0.05 * W, (fx - 0.045) * W);
  const ry = H * 0.052;
  ctx.beginPath();
  ctx.ellipse((lx + rx) / 2, H * 0.672, (rx - lx) / 2, ry, 0, 0, TAU);
  ctx.fillStyle = '#58a6ae';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#3d7c86';
  ctx.fillRect(lx, H * 0.678, rx - lx, ry * 2);
  ctx.strokeStyle = `rgba(214,238,240,${0.3 + 0.22 * Math.sin(t * 1.4)})`;
  ctx.lineWidth = 2;
  for (const [yy, amp] of [[0.655, 8], [0.688, 11]]) {
    ctx.beginPath();
    for (let x = lx + 8; x <= rx - 8; x += 14) {
      const y = yy * H + Math.sin(x * 0.02 + t * 1.6) * amp;
      if (x <= lx + 8) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // brash ice near the cliff
  const bits = year < 1985 ? 5 : year < 2005 ? 4 : 3;
  ctx.fillStyle = '#eef6f6';
  for (let k = 0; k < bits; k++) {
    const bx = rx - 0.018 * W - k * 0.02 * W;
    const by = H * (0.652 + (k % 2) * 0.022);
    ctx.beginPath();
    ctx.moveTo(bx, by - 6);
    ctx.lineTo(bx + 9, by);
    ctx.lineTo(bx - 7, by + 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(159,208,214,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse((lx + rx) / 2, H * 0.672, (rx - lx) / 2, ry, 0, 0, TAU);
  ctx.stroke();
}

function drawIce(year, fx, t) {
  const { x0, topAt, botAt } = tongueGeom(fx);
  const grad = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.79);
  grad.addColorStop(0, '#e6f2f4');
  grad.addColorStop(1, '#b7d8de');
  ctx.beginPath();
  ctx.moveTo(W + 4, H * 0.505);
  ctx.quadraticCurveTo((x0 + W) / 2, H * 0.512, x0, H * 0.6);
  ctx.quadraticCurveTo(x0 - 0.02 * W, H * 0.655, x0, H * 0.715);
  ctx.quadraticCurveTo((x0 + W) / 2, H * 0.775, W + 4, H * 0.782);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // medial moraine stripes along the flow
  ctx.strokeStyle = 'rgba(141,134,119,0.65)';
  ctx.lineWidth = Math.max(4, H * 0.011);
  for (const [sy, ey] of [[0.545, 0.628], [0.638, 0.662]]) {
    ctx.beginPath();
    ctx.moveTo(W, sy * H);
    ctx.quadraticCurveTo((x0 + W) / 2, ((sy + ey) / 2) * H * 1.03, x0 + 0.06 * (W - x0), ey * H);
    ctx.stroke();
  }
  // transverse crevasses
  ctx.strokeStyle = 'rgba(79,139,150,0.45)';
  ctx.lineWidth = Math.max(2, H * 0.006);
  for (let k = 0; k < 8; k++) {
    const xf = fx + (1 - fx) * (0.1 + k * 0.1);
    const xc = xf * W;
    ctx.beginPath();
    ctx.moveTo(xc - 0.01 * W, topAt(xf) + 0.008 * H);
    ctx.quadraticCurveTo(xc + 0.012 * W, (topAt(xf) + botAt(xf)) / 2, xc - 0.006 * W, botAt(xf) - 0.008 * H);
    ctx.stroke();
  }
  // lit rim with a slow glint
  ctx.strokeStyle = `rgba(244,250,251,${0.5 + 0.15 * Math.sin(t * 1.7)})`;
  ctx.lineWidth = Math.max(2, H * 0.004);
  ctx.beginPath();
  ctx.moveTo(W + 4, H * 0.505);
  ctx.quadraticCurveTo((x0 + W) / 2, H * 0.512, x0, H * 0.6);
  ctx.stroke();

  // snout: cliff into the lake, or grounded shadow on gravel
  if (year >= LAKE_BIRTH) {
    ctx.fillStyle = '#d5e9ec';
    ctx.beginPath();
    ctx.moveTo(x0 - 0.012 * W, H * 0.605);
    ctx.lineTo(x0 + 0.006 * W, H * 0.6);
    ctx.lineTo(x0 + 0.006 * W, H * 0.712);
    ctx.lineTo(x0 - 0.012 * W, H * 0.715);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e6e78';
    ctx.fillRect(x0 - 0.014 * W, H * 0.712, 0.022 * W, H * 0.007);
  } else {
    ctx.fillStyle = 'rgba(46,50,48,0.2)';
    ctx.beginPath();
    ctx.ellipse(x0 - 0.012 * W, H * 0.712, 0.02 * W, H * 0.012, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8f8774';
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.arc(x0 - (0.015 + k * 0.011) * W, H * (0.706 + (k % 3) * 0.008), 4, 0, TAU);
      ctx.fill();
    }
  }
}

function drawStreams(year, fx) {
  ctx.strokeStyle = 'rgba(194,212,214,0.8)';
  ctx.lineWidth = Math.max(2.5, H * 0.006);
  const startX = year < LAKE_BIRTH ? Math.max(0.02 * W, (fx - 0.03) * W) : 0.345 * W;
  const lanes = year < LAKE_BIRTH ? [0.66, 0.684, 0.708] : [0.678];
  for (let k = 0; k < lanes.length; k++) {
    const y0 = lanes[k] * H;
    ctx.beginPath();
    ctx.moveTo(startX, y0);
    for (let x = startX; x >= 0; x -= 0.05 * W) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.012 + k * 2.2) * H * 0.012);
    }
    ctx.stroke();
  }
}

function drawForeground(dry) {
  ctx.fillStyle = lerpColor([142, 145, 146], [168, 159, 141], dry);
  ctx.fillRect(0, H * 0.8, W, H * 0.2);
  for (const sp of speckles) {
    ctx.fillStyle = sp.c > 0.5 ? 'rgba(84,78,66,0.3)' : 'rgba(214,206,186,0.28)';
    ctx.beginPath();
    ctx.arc(sp.x * W, sp.y * H, sp.r, 0, TAU);
    ctx.fill();
  }
  const crackA = (0.5 * Math.max(0, dry - 0.45)) / 0.55;
  if (crackA > 0.02) {
    ctx.strokeStyle = `rgba(93,85,70,${crackA})`;
    ctx.lineWidth = 1.5;
    for (const pts of cracks) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const px = x * W;
        const py = y * H;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }
  const wet = 1 - dry;
  if (wet > 0.25) {
    ctx.strokeStyle = `rgba(194,212,214,${0.6 * wet})`;
    ctx.lineWidth = Math.max(3, H * 0.009);
    for (const [x0, y0] of [[0.3, 0.8], [0.42, 0.8]]) {
      ctx.beginPath();
      ctx.moveTo(x0 * W, y0 * H);
      for (let x = x0 * W; x >= -10; x -= 0.05 * W) {
        ctx.lineTo(x, y0 * H + Math.sin(x * 0.014 + x0 * 9) * H * 0.03 + (x / W) * H * 0.1);
      }
      ctx.stroke();
    }
  }
}

function drawStakes(year) {
  ctx.font = '600 12px "Inter Var", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const [date, xs] of STAKES) {
    if (year < date) continue;
    const x = xs * W;
    const top = H * 0.652;
    const base = H * 0.687;
    ctx.fillStyle = '#c8402e';
    ctx.fillRect(x - 1.75, top, 3.5, base - top);
    ctx.fillStyle = '#a53224';
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + 0.016 * W, top + H * 0.009);
    ctx.lineTo(x, top + H * 0.017);
    ctx.closePath();
    ctx.fill();
    const label = String(date);
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = '#f6f4ee';
    ctx.strokeStyle = 'rgba(23,36,42,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2 - 8, H * 0.618 - 10, tw + 16, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c2a30';
    ctx.fillText(label, x, H * 0.618 + 4);
  }
  ctx.textAlign = 'left';
}

function render(p, t) {
  const year = YEAR_START + p * YEAR_SPAN;
  const fx = frontX(year);
  const dry = smooth(clamp01((p - 0.35) / 0.6));

  drawSky();
  drawWalls();
  ctx.fillStyle = '#9a968a';
  ctx.fillRect(0, H * 0.565, W, H * 0.235);
  ctx.fillStyle = 'rgba(134,130,118,0.5)';
  const rnd = seeded(7);
  for (let i = 0; i < 60; i++) {
    ctx.fillRect(rnd() * W, (0.575 + rnd() * 0.21) * H, 6 + rnd() * 14, 2);
  }
  drawMoraines(year, fx);
  drawLake(year, fx, t);
  drawIce(year, fx, t);
  drawStreams(year, fx);
  drawForeground(dry);
  drawStakes(year);

  yearOut.textContent = String(Math.round(year));
}

function frame(nowMs) {
  // A frame callback's timestamp is milliseconds: make seconds once, right here.
  const t = nowMs / 1000;
  render(progress, t);
  requestAnimationFrame(frame);
}

if (document.fonts && document.fonts.load) {
  document.fonts.load('600 12px "Inter Var"');
}

layout();
render(0, 0);
window.addEventListener('resize', layout);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});
requestAnimationFrame(frame);
