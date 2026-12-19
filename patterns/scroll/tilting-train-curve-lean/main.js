/**
 * A tilting train takes a fast curve, drawn as a rail cross-section and scrubbed by scroll.
 *
 * The rail, wheelset and bogie are drawn in world coordinates and never rotate. The car body,
 * its table and the cup are drawn in a frame rotated about the body's pivot, so only the body
 * leans. The coffee surface is drawn horizontal in the world inside the tilted cup, which is
 * the whole trick of the tilting train. Speed, curve radius, lateral push and tilt are all
 * derived from the same scroll progress, so every readout agrees with the drawing. Each frame
 * is a pure function of progress and settles instantly at every scroll stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const V_MIN = 160; // km/h on the straight
const V_MAX = 250; // km/h through the tightest part of the curve
const MAX_TILT = 8; // degrees, the body's tilt limit
const TILT_START = 0.16; // scroll progress where the body begins to lean
const TILT_FULL = 0.8; // scroll progress where the lean reaches the limit
const CURVE_START = 0.2; // scroll progress where the straight ends
const CURVE_FULL = 0.85; // scroll progress where the curve is tightest
const R_START = 3600; // curve radius where the curve begins, metres
const R_END = 1800; // curve radius at the end
const TRACK_VH = 620; // scroll track height, in viewport heights
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.panel');
const track = document.querySelector('[data-track]');
const speedEl = document.querySelector('[data-speed]');
const tiltEl = document.querySelector('[data-tilt]');
const curveEl = document.querySelector('[data-curve]');

track.style.height = `${TRACK_VH}vh`;

const state = { progress: 0 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = 'Inter Var, system-ui, sans-serif';
let W = 0;
let H = 0;
let unit = 1;
let cx = 0; // car centre, x
let pivotY = 0; // body pivot, y
let railTop = 0;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rad = (deg) => (deg * Math.PI) / 180;

function layout() {
  W = Math.max(360, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  const box = panel.getBoundingClientRect();
  const left = Math.max(box.right + 40 * unit, W * 0.4);
  cx = Math.round(Math.min(left + (W - left) * 0.45, W - 250 * unit));
  railTop = H - 120 * unit;
  pivotY = railTop - 130 * unit;
}

const panelRight = () => panel.getBoundingClientRect().right;

// local (body-frame, pivot at origin) to world
function localToWorld(lx, ly, tilt) {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return [cx + lx * c + ly * s, pivotY - lx * s + ly * c];
}

function chip(text, x, y, align = 'left', accent = false) {
  ctx.font = `600 ${Math.round(11 * unit)}px ${SANS}`;
  const w = ctx.measureText(text).width + 16 * unit;
  const h = 22 * unit;
  const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgba(248, 244, 236, 0.95)';
  ctx.strokeStyle = accent ? 'rgba(184, 64, 28, 0.7)' : 'rgba(28, 26, 22, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left, y, w, h, 4 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent ? '#b8401c' : '#4a443a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + w / 2, y + h / 2 + 0.5);
}

function cupPath() {
  const u = unit;
  const cupX = -152 * u;
  ctx.beginPath();
  ctx.moveTo(cupX - 11.5 * u, -76 * u);
  ctx.lineTo(cupX - 14.5 * u, -108 * u);
  ctx.lineTo(cupX + 14.5 * u, -108 * u);
  ctx.lineTo(cupX + 11.5 * u, -76 * u);
  ctx.closePath();
}

function drawCup(tilt) {
  const u = unit;
  const cupX = -152 * u;
  // cup body, filled white
  cupPath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // coffee: clipped to the cup, its surface horizontal in the world
  ctx.save();
  cupPath();
  ctx.clip();
  const surfY = -96 * u;
  const tanT = Math.tan(tilt);
  const half = 15 * u;
  const dx = half / Math.max(0.2, Math.cos(tilt));
  ctx.beginPath();
  ctx.moveTo(cupX - dx, surfY - dx * tanT);
  ctx.lineTo(cupX + dx, surfY + dx * tanT);
  ctx.lineTo(cupX + 14 * u, -70 * u);
  ctx.lineTo(cupX - 14 * u, -70 * u);
  ctx.closePath();
  ctx.fillStyle = '#6f4423';
  ctx.fill();
  ctx.restore();
  // outline and handle, drawn whole after the clip
  cupPath();
  ctx.strokeStyle = '#211e19';
  ctx.lineWidth = 2.4 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cupX + 19.5 * u, -92 * u, 6.5 * u, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
}

function render(p) {
  const u = unit;
  // one state, derived once: the drawing and every readout below read from it
  const speed = V_MIN + (V_MAX - V_MIN) * p;
  const tilt = rad(MAX_TILT) * smooth(TILT_START, TILT_FULL, p);
  const ct = smooth(CURVE_START, CURVE_FULL, p);
  const radius = ct <= 0 ? 0 : Math.round((R_START + (R_END - R_START) * ct) / 10) * 10;
  const lateral = radius === 0 ? 0 : (speed / 3.6) ** 2 / radius;
  const deg = (tilt * 180) / Math.PI;

  speedEl.textContent = String(Math.round(speed));
  tiltEl.textContent = `${deg.toFixed(1)}\u00b0`;
  curveEl.textContent = radius === 0 ? 'straight' : `${radius.toLocaleString('en-US')} m`;

  ctx.fillStyle = '#ece7dd';
  ctx.fillRect(0, 0, W, H);

  const railBottom = railTop + 41 * u;
  const wheelY = railTop - 46 * u;

  // ground, ballast and rail — square to the world, always
  const gL = Math.max(cx - 330 * u, panelRight() + 24 * u);
  const gR = Math.min(cx + 330 * u, W - 30 * u);
  ctx.fillStyle = 'rgba(43, 39, 33, 0.14)';
  ctx.beginPath();
  ctx.moveTo(cx - 150 * u, railBottom);
  ctx.lineTo(cx - 250 * u, railBottom + 20 * u);
  ctx.lineTo(cx + 250 * u, railBottom + 20 * u);
  ctx.lineTo(cx + 150 * u, railBottom);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b2721';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(gL, railBottom + 1);
  ctx.lineTo(gR, railBottom + 1);
  ctx.stroke();
  ctx.fillStyle = '#2b2721';
  ctx.fillRect(cx - 17 * u, railTop, 34 * u, 13 * u);
  ctx.fillRect(cx - 7 * u, railTop + 13 * u, 14 * u, 15 * u);
  ctx.fillRect(cx - 44 * u, railTop + 28 * u, 88 * u, 13 * u);

  // bogie: axle, side frames, bolster — never rotates
  ctx.strokeStyle = '#35302a';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(cx - 116 * u, wheelY);
  ctx.lineTo(cx + 116 * u, wheelY);
  ctx.stroke();
  ctx.fillStyle = '#35302a';
  ctx.beginPath();
  ctx.roundRect(cx - 122 * u, wheelY - 48 * u, 26 * u, 98 * u, 5 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx + 96 * u, wheelY - 48 * u, 26 * u, 98 * u, 5 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - 122 * u, wheelY - 64 * u, 244 * u, 16 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#ece7dd';
  ctx.beginPath();
  ctx.arc(cx, wheelY - 56 * u, 6 * u, 0, Math.PI * 2);
  ctx.fill();

  // wheelset
  ctx.beginPath();
  ctx.arc(cx, wheelY, 46 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#f9f6ee';
  ctx.fill();
  ctx.strokeStyle = '#211e19';
  ctx.lineWidth = 3.4 * u;
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.arc(cx, wheelY, 36 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#211e19';
  ctx.beginPath();
  ctx.arc(cx, wheelY, 6.5 * u, 0, Math.PI * 2);
  ctx.fill();

  // air bellows, between bogie and body: one side squashes as the other stretches
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  for (const lx of [-92, 92]) {
    const ax = cx + lx * u * c;
    const ay = pivotY - lx * u * s;
    const top = Math.min(ay, wheelY - 48 * u);
    const bot = Math.max(ay, wheelY - 48 * u);
    ctx.fillStyle = '#b8401c';
    ctx.strokeStyle = '#211e19';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.roundRect(ax - 15 * u, top, 30 * u, Math.max(6 * u, bot - top), 6 * u);
    ctx.fill();
    ctx.stroke();
  }

  // car body, table and cup: the only things that lean
  ctx.save();
  ctx.translate(cx, pivotY);
  ctx.rotate(-tilt);
  ctx.beginPath();
  ctx.moveTo(-222 * u, 4 * u);
  ctx.lineTo(-224 * u, -172 * u);
  ctx.quadraticCurveTo(-226 * u, -252 * u, -186 * u, -262 * u);
  ctx.lineTo(186 * u, -262 * u);
  ctx.quadraticCurveTo(226 * u, -252 * u, 224 * u, -172 * u);
  ctx.lineTo(222 * u, 4 * u);
  ctx.closePath();
  ctx.fillStyle = '#f9f6ee';
  ctx.fill();
  ctx.strokeStyle = '#211e19';
  ctx.lineWidth = 3.4 * u;
  ctx.stroke();
  ctx.fillStyle = '#211e19';
  ctx.fillRect(-218 * u, 0, 436 * u, 5 * u);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(-192 * u, -238 * u);
  ctx.lineTo(192 * u, -238 * u);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#211e19';
  ctx.fillRect(-194 * u, -76 * u, 78 * u, 7 * u);
  ctx.fillRect(-158 * u, -69 * u, 7 * u, 69 * u);
  ctx.fillRect(120 * u, -78 * u, 84 * u, 8 * u);
  ctx.fillRect(196 * u, -150 * u, 8 * u, 152 * u);
  ctx.fillRect(128 * u, -70 * u, 7 * u, 70 * u);
  drawCup(tilt);
  ctx.restore();

  // true level: a dashed world-horizontal through the cup, out onto clear paper at the left
  const lvl = localToWorld(-152 * u, -91 * u, tilt);
  const ly = lvl[1];
  const lx0 = panelRight() + 30 * u;
  const lx1 = lvl[0] + 84 * u;
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.5)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(lx0, ly + 0.5);
  ctx.lineTo(lx1, ly + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  chip('TRUE LEVEL', lx0 + 4 * u, ly - 28 * u, 'left');

  // protractor: world-vertical plumb, body axis, the arc between, and the tilt-limit tick
  const pvx = cx;
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.45)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(pvx, pivotY - 6 * u);
  ctx.lineTo(pvx, pivotY - 128 * u);
  ctx.stroke();
  ctx.setLineDash([]);
  const limA = -Math.PI / 2 - rad(MAX_TILT);
  ctx.strokeStyle = '#b8401c';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(pvx + 86 * u * Math.cos(limA), pivotY + 86 * u * Math.sin(limA));
  ctx.lineTo(pvx + 100 * u * Math.cos(limA), pivotY + 100 * u * Math.sin(limA));
  ctx.stroke();
  if (tilt > 0.005) {
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(pvx - 126 * u * s, pivotY - 126 * u * c);
    ctx.lineTo(pvx, pivotY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(pvx, pivotY, 92 * u, -Math.PI / 2, -Math.PI / 2 - tilt, true);
    ctx.stroke();
  }
  const midA = -Math.PI / 2 - tilt / 2;
  chip(`${deg.toFixed(1)}\u00b0`, pvx + 114 * u * Math.cos(midA), pivotY + 114 * u * Math.sin(midA) - 11 * u, 'center', true);

  // the sideways push the lean is there to absorb
  chip(
    radius === 0 ? 'STRAIGHT RAIL' : `SIDEWAYS PUSH ${lateral.toFixed(1)} M/S\u00b2`,
    panelRight() + 110 * u,
    104 * u,
    'left',
    true,
  );
  if (lateral > 0.01) {
    const ax = panelRight() + 110 * u;
    const ay = 136 * u;
    const len = Math.min(lateral * 62 * u, W - ax - 26 * u);
    ctx.strokeStyle = '#b8401c';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + len, ay);
    ctx.stroke();
    ctx.fillStyle = '#b8401c';
    ctx.beginPath();
    ctx.moveTo(ax + len + 12 * u, ay);
    ctx.lineTo(ax + len, ay - 6 * u);
    ctx.lineTo(ax + len, ay + 6 * u);
    ctx.closePath();
    ctx.fill();
  }

  // speed streaks alongside the car, growing with the speedometer; none on the straight
  if (speed > V_MIN + 20) {
    const alpha = 0.22 + ((speed - V_MIN) / (V_MAX - V_MIN)) * 0.24;
    ctx.strokeStyle = `rgba(33, 30, 25, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 3 * u;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const y = H * (0.36 + i * 0.075);
      const len = (10 + (speed - V_MIN) * 1.7) * (1 - i * 0.12);
      const x0 = cx + 235 * u;
      const x1 = Math.min(x0 + len, W - 26 * u);
      if (x1 - x0 < 4 * u) continue;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // the label that lands on the part that stays true
  chip('BOGIE STAYS SQUARE', cx + 150 * u, wheelY - 22 * u, 'left');
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.7)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(cx + 146 * u, wheelY - 11 * u);
  ctx.lineTo(cx + 126 * u, wheelY - 6 * u);
  ctx.stroke();
  ctx.fillStyle = '#211e19';
  ctx.beginPath();
  ctx.arc(cx + 126 * u, wheelY - 6 * u, 2.6 * u, 0, Math.PI * 2);
  ctx.fill();
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.progress = self.progress;
  },
});

function frame() {
  render(state.progress);
  requestAnimationFrame(frame);
}

layout();
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
