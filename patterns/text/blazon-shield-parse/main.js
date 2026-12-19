/**
 * Blazon parse. The page scrolls and a coat of arms paints itself in blazon order: the sable
 * field floods in, the golden bend draws corner to corner, three argent mullets pop in, and
 * the bordure runs round the rim. Each phrase in the copy highlights while its charge paints.
 * The shield is drawn straight from scroll progress, so every stop settles at once.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAGES = [
  { at: 0.06, until: 0.26 }, // Sable — the field floods in
  { at: 0.38, until: 0.72 }, // a bend Or — the golden band draws across
  { at: 0.76, until: 0.9 }, // between three mullets Argent
  { at: 0.92, until: 0.99 }, // within a bordure Or
];
const BAND = 0.3; // width of the bend as a share of the shield's width
const MULLET_R = 0.075; // mullet radius as a share of the shield's height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const items = [...document.querySelectorAll('[data-phrase]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const READ = ['— / IV', 'I / IV', 'II / IV', 'III / IV', 'IV / IV'];

let W = 1;
let H = 1;
let S = {};
let outline = [];
let cum = [];
let perimeter = 0;
let progress = 0;
let lastRead = -1;

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const ease = (k) => k * k * (3 - 2 * k);
const back = (k) => {
  const c = 1.7;
  const q = k - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};

function cubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const hs = H * 0.78;
  const ws = hs * 0.62;
  S = { cx: W * 0.68, top: (H - hs) / 2 - 4, h: hs, w: ws };
  outline = [];
  const { cx, top, w, h } = S;
  const l = cx - w / 2;
  const r = cx + w / 2;
  const bot = top + h;
  for (let i = 0; i <= 6; i++) outline.push([lerp(l, r, i / 6), top]);
  for (let i = 1; i <= 34; i++) outline.push(cubic([r, top], [r, top + 0.6 * h], [cx + 0.3 * w, top + 0.86 * h], [cx, bot], i / 34));
  for (let i = 1; i <= 34; i++) outline.push(cubic([cx, bot], [cx - 0.3 * w, top + 0.86 * h], [l, top + 0.6 * h], [l, top], i / 34));
  cum = [0];
  for (let i = 1; i < outline.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]));
  }
  perimeter = cum[cum.length - 1];
}

function tracePath() {
  const p = new Path2D();
  p.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) p.lineTo(outline[i][0], outline[i][1]);
  p.closePath();
  return p;
}

function strokePartial(width, color, k) {
  const target = perimeter * k;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  let i = 1;
  for (; i < outline.length && cum[i] <= target; i++) ctx.lineTo(outline[i][0], outline[i][1]);
  if (i < outline.length) {
    const seg = cum[i] - cum[i - 1];
    const f = seg > 0 ? (target - cum[i - 1]) / seg : 0;
    ctx.lineTo(lerp(outline[i - 1][0], outline[i][0], f), lerp(outline[i - 1][1], outline[i][1], f));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function star(x, y, R) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? R : R * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#e9ecef';
  ctx.fill();
  ctx.strokeStyle = '#45413a';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function draw(p) {
  const { cx, top, w, h } = S;
  const path = tracePath();
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.translate(cx, top + h + 6);
  ctx.scale(1, 0.14);
  const shg = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.62);
  shg.addColorStop(0, 'rgba(56, 40, 16, 0.32)');
  shg.addColorStop(1, 'rgba(56, 40, 16, 0)');
  ctx.fillStyle = shg;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f8f1e1';
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  const rim = ctx.createLinearGradient(cx, top, cx, top + h);
  rim.addColorStop(0, 'rgba(255, 252, 244, 0.75)');
  rim.addColorStop(0.5, 'rgba(214, 196, 158, 0.22)');
  rim.addColorStop(1, 'rgba(160, 138, 96, 0.28)');
  ctx.fillStyle = rim;
  ctx.fill(path);
  ctx.restore();

  if (p > STAGES[0].at) {
    const k = ease(norm(p, STAGES[0].at, STAGES[0].until));
    ctx.save();
    ctx.clip(path);
    const fg = ctx.createLinearGradient(0, top, 0, top + h);
    fg.addColorStop(0, '#2a2735');
    fg.addColorStop(1, '#16141d');
    ctx.fillStyle = fg;
    ctx.fillRect(cx - w, top, w * 2, h * k + 2);
    ctx.restore();
  }

  const bk = norm(p, STAGES[1].at, STAGES[1].until);
  if (bk > 0) {
    const ke = ease(bk);
    ctx.save();
    ctx.clip(path);
    const ax = cx - w / 2;
    const ay = top + 0.1 * h;
    const bx = cx + w / 2;
    const by = top + 0.9 * h;
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy);
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const half = (w * BAND) / 2;
    const x0 = ax - ux * 0.22 * L;
    const y0 = ay - uy * 0.22 * L;
    const reach = 1.44 * L * ke;
    const xe = x0 + ux * reach;
    const ye = y0 + uy * reach;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * half, y0 + ny * half);
    ctx.lineTo(xe + nx * half, ye + ny * half);
    ctx.lineTo(xe - nx * half, ye - ny * half);
    ctx.lineTo(x0 - nx * half, y0 - ny * half);
    ctx.closePath();
    const bg = ctx.createLinearGradient(ax, ay, bx, by);
    bg.addColorStop(0, '#d2a437');
    bg.addColorStop(0.5, '#c3942a');
    bg.addColorStop(1, '#d8ad45');
    ctx.fillStyle = bg;
    ctx.fill();
    if (bk > 0.96) {
      ctx.strokeStyle = 'rgba(122, 86, 16, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * half, y0 + ny * half);
      ctx.lineTo(x0 + ux * 1.44 * L + nx * half, y0 + uy * 1.44 * L + ny * half);
      ctx.moveTo(x0 - nx * half, y0 - ny * half);
      ctx.lineTo(x0 + ux * 1.44 * L - nx * half, y0 + uy * 1.44 * L - ny * half);
      ctx.stroke();
    }
    ctx.restore();
  }

  const mullets = [
    [cx + 0.34 * w, top + 0.13 * h],
    [cx - 0.16 * w, top + 0.64 * h],
    [cx - 0.3 * w, top + 0.52 * h],
  ];
  mullets.forEach(([mx, my], i) => {
    const m0 = STAGES[2].at + i * 0.045;
    const k = norm(p, m0, m0 + 0.05);
    if (k <= 0) return;
    star(mx, my, Math.max(1, MULLET_R * h * back(k)));
  });

  const b4 = norm(p, STAGES[3].at, STAGES[3].until);
  if (b4 > 0) {
    const ke = ease(b4);
    ctx.save();
    ctx.clip(path);
    const bw = h * 0.055;
    strokePartial(bw + 5, 'rgba(122, 86, 16, 0.95)', ke);
    strokePartial(bw, '#c99b2e', ke);
    ctx.restore();
  }

  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2b2115';
  ctx.lineWidth = 3.5;
  ctx.stroke(path);
}

function sync(p) {
  let done = 0;
  items.forEach((el, i) => {
    const s = STAGES[i];
    const isDone = p >= s.until;
    if (isDone) done++;
    el.classList.toggle('is-active', p >= s.at && p < s.until);
    el.classList.toggle('is-done', isDone);
  });
  fill.style.transform = `scaleX(${p})`;
  if (done !== lastRead) {
    readout.textContent = READ[done];
    lastRead = done;
  }
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    draw(progress);
    sync(progress);
  },
});

layout();
draw(0);
sync(0);
window.addEventListener('resize', () => {
  layout();
  draw(progress);
});
