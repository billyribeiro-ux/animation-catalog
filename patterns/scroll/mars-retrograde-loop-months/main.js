/**
 * Mars retrograde, drawn as a star atlas and scrubbed by scroll. Mars walks east along
 * the ecliptic band, stalls at its December station, cuts a dotted loop backward, then
 * resumes east. The chart — stars, faint constellations, month ticks, dated marks — is a
 * pure function of scroll progress, so the captured stops land on 4 November (walking
 * east), 28 December (mid-loop, retrograde) and 30 March (resumed, chart complete).
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // scroll length of the stage, in viewport heights (see .track)
const X0 = 0.3; // sky span of the season, as viewport fractions
const X1 = 0.9;
const Y_ECL = 0.6; // height of the ecliptic band
const BAND = 37; // half-height of the band, px
const LOOP_L = 260; // how far the dotted spur reaches back at the loop, px
const LOOP_H = 64; // how high the loop lifts above the ecliptic, px
const SEASON = 151; // 1 Nov to 31 Mar, in days
const S1 = 37; // first station, 8 Dec
const S2 = 101; // second station, 12 Feb
const OPP = 69; // opposition, 8 Jan
// scroll fraction -> season day; the gate's 0 / 50 / 100 stops land on the three beats
const P_TO_D = [
  [0, 3],
  [0.12, 24],
  [0.26, 37],
  [0.5, 58],
  [0.74, 101],
  [1, 146],
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const dateEl = document.querySelector('[data-date]');
const phaseEl = document.querySelector('[data-phase]');
let W = 1;
let H = 1;
let nebula = null;

const lerp = (a, b, t) => a + (b - a) * t;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // deep indigo paper with two faint washes, prerendered once per size
  nebula = document.createElement('canvas');
  nebula.width = canvas.width;
  nebula.height = canvas.height;
  const nctx = nebula.getContext('2d');
  nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const base = nctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#0d1322');
  base.addColorStop(1, '#090d17');
  nctx.fillStyle = base;
  nctx.fillRect(0, 0, W, H);
  for (const [fx, fy, fr, col] of [
    [0.68, 0.35, 0.45, 'rgba(96,116,168,0.10)'],
    [0.25, 0.75, 0.4, 'rgba(146,116,84,0.07)'],
  ]) {
    const g = nctx.createRadialGradient(fx * W, fy * H, 10, fx * W, fy * H, fr * W);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(0, 0, W, H);
  }
}
window.addEventListener('resize', resize);
resize();

// warm glow sprite for the planet and its halo
const GLOW = document.createElement('canvas');
GLOW.width = 128;
GLOW.height = 128;
{
  const gctx = GLOW.getContext('2d');
  const g = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,196,130,0.6)');
  g.addColorStop(0.4, 'rgba(230,140,70,0.22)');
  g.addColorStop(1, 'rgba(230,140,70,0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 128, 128);
}

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// fixed star field; the sky behind the headline and the lede is kept clear
const rnd = mulberry32(20261214);
const STARS = [];
while (STARS.length < 430) {
  const fx = 0.03 + rnd() * 0.94;
  const fy = 0.05 + rnd() * 0.9;
  if ((fx < 0.74 && fy < 0.26) || (fx < 0.42 && fy < 0.44)) continue;
  STARS.push({ fx, fy, r: 0.5 + Math.pow(rnd(), 2.2) * 1.5, a: 0.18 + rnd() * 0.6, blue: rnd() < 0.22 });
}

const FIGURES = [
  {
    name: 'GEMINI',
    pts: [
      [0.62, 0.33],
      [0.648, 0.385],
      [0.688, 0.345],
      [0.732, 0.392],
      [0.762, 0.322],
      [0.79, 0.375],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 5],
      [3, 4],
      [4, 5],
    ],
    label: [0.705, 0.282],
  },
  {
    name: 'LEO',
    pts: [
      [0.828, 0.30],
      [0.862, 0.352],
      [0.898, 0.315],
      [0.926, 0.365],
      [0.9, 0.255],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
    ],
    label: [0.872, 0.25],
  },
  {
    name: 'HYDRA',
    pts: [
      [0.1, 0.758],
      [0.158, 0.786],
      [0.224, 0.77],
      [0.286, 0.796],
      [0.344, 0.781],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    label: [0.222, 0.728],
  },
];

const EVENTS = [
  { d: S1, text: '8 DEC — FIRST STATION', ax: -16, ay: 46, align: 'right' },
  { d: OPP, text: '8 JAN — OPPOSITION', ax: 0, ay: -28, align: 'center' },
  { d: S2, text: '12 FEB — SECOND STATION', ax: 16, ay: 46, align: 'left' },
];
const MONTHS_TICKS = [
  [0, 'NOV'],
  [30, 'DEC'],
  [61, 'JAN'],
  [89, 'FEB'],
  [117, 'MAR'],
];
const MONTH_FULL = [
  [0, 'November'],
  [30, 'December'],
  [61, 'January'],
  [89, 'February'],
  [117, 'March'],
];

function pToD(p) {
  for (let i = 1; i < P_TO_D.length; i++) {
    if (p <= P_TO_D[i][0]) {
      const [p0, d0] = P_TO_D[i - 1];
      const [p1, d1] = P_TO_D[i];
      return d0 + ((p - p0) / (p1 - p0)) * (d1 - d0);
    }
  }
  return P_TO_D[P_TO_D.length - 1][1];
}
// the retrograde spur: a backward triangle wave inside the station window, lifting as it goes
function back(d) {
  if (d <= S1 || d >= S2) return 0;
  const u = (d - S1) / (S2 - S1);
  return -LOOP_L * (u < 0.5 ? u * 2 : 2 - u * 2);
}
function lift(d) {
  if (d <= S1 || d >= S2) return 0;
  const u = (d - S1) / (S2 - S1);
  return -LOOP_H * Math.sin(Math.PI * u);
}
const skyX = (d) => (X0 + (d / SEASON) * (X1 - X0)) * W;
const bandCy = (x) => H * Y_ECL + Math.sin((((x / W) - 0.08) / 0.84) * Math.PI) * 14;
function marsXY(d) {
  const bx = skyX(d);
  return [bx + back(d), bandCy(bx) + lift(d)];
}

function drawStars() {
  for (const s of STARS) {
    const x = s.fx * W;
    const y = s.fy * H;
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = s.blue ? `rgba(190,205,235,${s.a})` : `rgba(232,226,208,${s.a})`;
    ctx.fill();
    if (s.r > 1.55) {
      ctx.strokeStyle = `rgba(232,226,208,${s.a * 0.5})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - s.r * 3.4, y);
      ctx.lineTo(x + s.r * 3.4, y);
      ctx.moveTo(x, y - s.r * 3.4);
      ctx.lineTo(x, y + s.r * 3.4);
      ctx.stroke();
    }
  }
}

function drawFigures() {
  ctx.font = 'italic 400 15px "Lora Var"';
  ctx.textAlign = 'center';
  for (const f of FIGURES) {
    ctx.strokeStyle = 'rgba(232,226,208,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [a, b] of f.links) {
      ctx.moveTo(f.pts[a][0] * W, f.pts[a][1] * H);
      ctx.lineTo(f.pts[b][0] * W, f.pts[b][1] * H);
    }
    ctx.stroke();
    for (const [fx, fy] of f.pts) {
      ctx.beginPath();
      ctx.arc(fx * W, fy * H, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(232,226,208,0.7)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,226,208,0.42)';
    ctx.fillText(f.name, f.label[0] * W, f.label[1] * H);
  }
  ctx.textAlign = 'left';
}

function drawBorder() {
  ctx.strokeStyle = 'rgba(232,226,208,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20.5, 20.5, W - 41, H - 41);
  ctx.strokeStyle = 'rgba(232,226,208,0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(28.5, 28.5, W - 57, H - 57);
  ctx.strokeStyle = 'rgba(232,226,208,0.3)';
  for (let i = 1; i < 20; i++) {
    const x = 28 + ((W - 56) * i) / 20;
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, 34);
    ctx.moveTo(x, H - 28);
    ctx.lineTo(x, H - 34);
    ctx.stroke();
  }
}

function drawBand() {
  const x0 = W * 0.06;
  const x1 = W * 0.94;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 24) {
    const y = bandCy(x) - BAND;
    if (x === x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let x = x1; x >= x0; x -= 24) ctx.lineTo(x, bandCy(x) + BAND);
  ctx.closePath();
  ctx.fillStyle = 'rgba(232,226,208,0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,226,208,0.22)';
  ctx.lineWidth = 1;
  for (const side of [-BAND, BAND]) {
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 24) {
      const y = bandCy(x) + side;
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // month ticks and names under the band; day ticks above it
  ctx.strokeStyle = 'rgba(232,226,208,0.35)';
  ctx.fillStyle = 'rgba(232,226,208,0.6)';
  ctx.font = '500 12px "Inter Var"';
  ctx.letterSpacing = '0.18em';
  ctx.textAlign = 'center';
  for (const [d, name] of MONTHS_TICKS) {
    const x = skyX(d);
    const y = bandCy(x);
    ctx.beginPath();
    ctx.moveTo(x, y + BAND);
    ctx.lineTo(x, y + BAND + 9);
    ctx.stroke();
    ctx.fillText(name, x, y + BAND + 30);
  }
  ctx.strokeStyle = 'rgba(232,226,208,0.22)';
  for (let d = 10; d < SEASON; d += 10) {
    const x = skyX(d);
    const y = bandCy(x);
    ctx.beginPath();
    ctx.moveTo(x, y - BAND);
    ctx.lineTo(x, y - BAND - 5);
    ctx.stroke();
  }
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawPath(dCur) {
  ctx.save();
  // the season's whole road, as a faint guide
  ctx.setLineDash([2, 9]);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(232,226,208,0.16)';
  ctx.beginPath();
  for (let d = 3; d <= SEASON - 1; d += 1.5) {
    const [x, y] = marsXY(d);
    if (d <= 3.01) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // the traced road, in ochre dots, up to today
  ctx.setLineDash([1.8, 7]);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(208,138,74,0.95)';
  ctx.beginPath();
  for (let d = 3; d <= dCur; d += 1.2) {
    const [x, y] = marsXY(d);
    if (d <= 3.01) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawEvents(dCur) {
  ctx.font = '500 12px "Inter Var"';
  ctx.letterSpacing = '0.14em';
  for (const ev of EVENTS) {
    const a = Math.min(1, Math.max(0, (dCur - ev.d - 1.5) / 4));
    if (a <= 0) continue;
    const [x, y] = marsXY(ev.d);
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(236,231,219,0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,226,208,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // the label rides on its own small ink plate, so it never sits on the drawing
    const tw = ctx.measureText(ev.text).width;
    const tx = ev.align === 'right' ? x + ev.ax - tw : ev.align === 'center' ? x + ev.ax - tw / 2 : x + ev.ax;
    const ty = y + ev.ay;
    ctx.fillStyle = 'rgba(9,13,24,0.78)';
    ctx.beginPath();
    ctx.roundRect(tx - 8, ty - 14, tw + 16, 21, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,226,208,0.22)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(236,231,219,0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(ev.text, tx, ty + 1);
  }
  ctx.globalAlpha = 1;
  ctx.letterSpacing = '0px';
}

function drawRose() {
  const cx = W - 104;
  const cy = H - 112;
  const r = 40;
  ctx.strokeStyle = 'rgba(232,226,208,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232,226,208,0.25)';
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const len = i % 2 === 0 ? r - 4 : r * 0.62;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(232,226,208,0.6)' : 'rgba(232,226,208,0.3)';
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,226,208,0.7)';
  ctx.font = '600 12px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 8);
  ctx.textAlign = 'left';
}

function drawScale() {
  const x = W * 0.58;
  const y = H - 74;
  const w = 120;
  ctx.strokeStyle = 'rgba(232,226,208,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y + 5);
  ctx.moveTo(x + w, y - 5);
  ctx.lineTo(x + w, y + 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,226,208,0.55)';
  ctx.font = '500 10px "Inter Var"';
  ctx.letterSpacing = '0.16em';
  ctx.textAlign = 'center';
  ctx.fillText('10° OF SKY', x + w / 2, y - 12);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawMars(dCur) {
  const [x, y] = marsXY(dCur);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(GLOW, x - 34, y - 34, 68, 68);
  ctx.restore();
  const disk = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, 12);
  disk.addColorStop(0, '#f4b26b');
  disk.addColorStop(0.65, '#cd7631');
  disk.addColorStop(1, '#8a4a1e');
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fillStyle = disk;
  ctx.fill();
  ctx.font = '600 11px "Inter Var"';
  ctx.letterSpacing = '0.22em';
  const flip = x + 96 > W - 40;
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillStyle = 'rgba(236,231,219,0.85)';
  ctx.fillText('MARS', flip ? x - 20 : x + 20, y - 16);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};

function draw(p) {
  const dCur = pToD(p);
  ctx.drawImage(nebula, 0, 0, W, H);
  drawStars();
  drawFigures();
  drawBorder();
  drawBand();
  drawPath(dCur);
  drawEvents(dCur);
  drawRose();
  drawScale();
  drawMars(dCur);
  // the dated chip
  let m = MONTH_FULL[0];
  for (const ms of MONTH_FULL) if (dCur >= ms[0]) m = ms;
  setText(dateEl, `${Math.round(dCur - m[0] + 1)} ${m[1]}`);
  let name = 'Direct';
  let mark = '→';
  let cls = 'phase';
  if (Math.abs(dCur - S1) <= 2.5 || Math.abs(dCur - S2) <= 2.5) {
    name = 'Station';
    mark = '·';
    cls = 'phase station';
  } else if (dCur > S1 && dCur < S2) {
    name = 'Retrograde';
    mark = '←';
    cls = 'phase retro';
  }
  setText(phaseEl, `${mark} ${name}`);
  phaseEl.className = cls;
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  draw(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
