/**
 * Espresso lever extract swap. On click the portafilter quarter-turns into the group head,
 * the lever draws down, a tiger-striped crema extraction wipes the outgoing view away, and
 * the finished cup slides along the drip tray onto the new view. Everything on the canvas
 * is a pure function of a pose object tweened in seconds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOCK_AT = 0.1;     // seconds after the click when the quarter-turn starts
const LOCK_TIME = 0.45;  // seconds the portafilter lock takes
const LEVER_AT = 0.55;   // seconds when the lever starts to draw
const LEVER_TIME = 0.7;  // seconds the draw takes
const WIPE_AT = 0.75;    // seconds when the extraction crosses the page
const WIPE_TIME = 1.1;   // seconds the tiger-stripe reveal takes
const POUR_AT = 0.8;     // seconds when the streams open
const POUR_TIME = 0.25;  // seconds the streams take to open
const FILL_TIME = 0.65;  // seconds the cup takes to fill
const SLIDE_AT = 1.52;   // seconds when the finished cup slides away
const SLIDE_TIME = 0.36; // seconds the slide along the tray takes
const LEVER_UP = -0.12;  // lever angle from vertical, at rest
const LEVER_DOWN = 2.35; // lever angle from vertical, drawn
const CREMA = ['#8a4a22', '#d99a55', '#5f3016', '#e7b578', '#a9632c', '#c97e3f', '#f0d0a0'];
const STRIPE = ['#a8401f', '#f2dcae', '#d99a55', '#7f3115']; // edge bands: rust, cream, tan, deep rust
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');
const goBtn = document.querySelector('.go');
const backBtn = document.querySelector('.back');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const G = {};
const pose = { lock: 0, lever: 0, wipe: 0, pour: 0, fill: 0, gauge: 0, slide: 0 };

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  G.tray = { x: W * 0.44, w: W * 0.5, y: H * 0.845, h: H * 0.05 };
  G.body = { x: W * 0.735, w: W * 0.145, top: H * 0.3 };
  G.pivot = { x: W * 0.807, y: H * 0.295 };
  G.leverL = H * 0.22;
  G.gh = { x: W * 0.645, w: W * 0.09, y: H * 0.5, h: H * 0.065 };
  G.cup = { w: W * 0.075, h: H * 0.115, x0: W * 0.685, x1: W * 0.5 };
  G.gauge = { x: W * 0.807, y: H * 0.415, r: W * 0.021 };
}
layout();
window.addEventListener('resize', layout);

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function drawMachine(c, p) {
  const steel = '#262a31';
  const dark = '#181b20';
  const lite = '#434a56';
  const brass = '#c08848';
  const brassD = '#7d5426';
  const chrome = '#d9dee5';
  const cream = '#f2ece1';
  const t = G.tray;
  const b = G.body;
  const gh = G.gh;

  c.fillStyle = 'rgba(10,6,3,0.3)';
  c.beginPath();
  c.ellipse(t.x + t.w / 2, t.y + t.h + 8, t.w * 0.52, 14, 0, 0, 7);
  c.fill();

  rr(c, t.x, t.y, t.w, t.h, 8);
  c.fillStyle = steel;
  c.fill();
  c.fillStyle = lite;
  c.fillRect(t.x + 6, t.y + 3, t.w - 12, 3);
  c.fillStyle = dark;
  for (let i = 0; i < 14; i++) {
    c.fillRect(t.x + 18 + i * ((t.w - 36) / 14), t.y + t.h * 0.45, (t.w - 36) / 14 - 8, t.h * 0.3);
  }

  rr(c, b.x, b.top, b.w, t.y + t.h * 0.4 - b.top, 10);
  c.fillStyle = steel;
  c.fill();
  rr(c, b.x + 10, b.top + 14, b.w - 20, t.y - b.top - 26, 8);
  c.fillStyle = dark;
  c.fill();
  c.fillStyle = lite;
  c.fillRect(b.x + 4, b.top + 12, 4, t.y - b.top - 24);
  rr(c, b.x - 8, b.top - 14, b.w + 16, 16, 6);
  c.fillStyle = dark;
  c.fill();
  c.fillStyle = brass;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(b.x + b.w / 2 + (i - 1) * 14, b.top + 30, 3, 0, 7);
    c.fill();
  }

  rr(c, gh.x, gh.y, gh.w, gh.h, 6);
  c.fillStyle = brass;
  c.fill();
  rr(c, gh.x, gh.y + gh.h - 8, gh.w, 8, 3);
  c.fillStyle = brassD;
  c.fill();
  c.fillStyle = brassD;
  c.fillRect(gh.x + gh.w * 0.18, gh.y + gh.h, 8, 12);
  c.fillRect(gh.x + gh.w * 0.55, gh.y + gh.h, 8, 12);

  // Portafilter: starts lowered and turned out, quarter-turns up into the group head.
  const seat = p.lock;
  const ang = (seat - 1) * 0.7;
  const cx = gh.x + gh.w * 0.45 + (1 - seat) * 26;
  const cy = gh.y + gh.h + 16 + (1 - seat) * 34;
  c.save();
  c.translate(cx, cy);
  c.rotate(ang);
  rr(c, -22, -12, 44, 24, 6);
  c.fillStyle = brassD;
  c.fill();
  c.strokeStyle = '#17181c';
  c.lineWidth = 13;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-20, 2);
  c.lineTo(-150, 10);
  c.stroke();
  c.restore();

  // Lever arm on its pivot.
  const th = LEVER_UP + p.lever * (LEVER_DOWN - LEVER_UP);
  const tip = { x: G.pivot.x - Math.sin(th) * G.leverL, y: G.pivot.y - Math.cos(th) * G.leverL };
  c.strokeStyle = '#3a3f48';
  c.lineWidth = 20;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(G.pivot.x, G.pivot.y);
  c.lineTo(tip.x, tip.y);
  c.stroke();
  c.strokeStyle = chrome;
  c.lineWidth = 13;
  c.beginPath();
  c.moveTo(G.pivot.x, G.pivot.y);
  c.lineTo(tip.x, tip.y);
  c.stroke();
  c.beginPath();
  c.arc(tip.x, tip.y, 13, 0, 7);
  c.fillStyle = '#4a2e1c';
  c.fill();
  c.beginPath();
  c.arc(G.pivot.x, G.pivot.y, 14, 0, 7);
  c.fillStyle = brass;
  c.fill();

  // Pressure gauge: the needle rises with the pull and settles when it is done.
  const g = G.gauge;
  c.beginPath();
  c.arc(g.x, g.y, g.r, 0, 7);
  c.fillStyle = cream;
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = brass;
  c.stroke();
  c.strokeStyle = '#5a5148';
  c.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    const ta = -2.35 + (i / 6) * 1.7;
    c.beginPath();
    c.moveTo(g.x + Math.sin(ta) * g.r * 0.72, g.y - Math.cos(ta) * g.r * 0.72);
    c.lineTo(g.x + Math.sin(ta) * g.r * 0.88, g.y - Math.cos(ta) * g.r * 0.88);
    c.stroke();
  }
  const na = -2.35 + p.gauge * 1.7;
  c.strokeStyle = '#a33418';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(g.x, g.y);
  c.lineTo(g.x + Math.sin(na) * g.r * 0.7, g.y - Math.cos(na) * g.r * 0.7);
  c.stroke();
  c.beginPath();
  c.arc(g.x, g.y, 4, 0, 7);
  c.fillStyle = '#2a2620';
  c.fill();
}

function drawStreams(c, p) {
  if (p.pour <= 0.01) return;
  const gh = G.gh;
  const rimY = G.tray.y - G.cup.h;
  const tsec = performance.now() / 1000;
  for (let i = 0; i < 2; i++) {
    const x0 = gh.x + gh.w * (0.18 + i * 0.37) + 4;
    const len = (rimY - (gh.y + gh.h + 12)) * Math.min(1, p.pour * 1.15);
    const wig = Math.sin(tsec * 34 + i * 2.4) * 1.6 * p.pour;
    c.strokeStyle = 'rgba(201,126,63,0.95)';
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x0, gh.y + gh.h + 12);
    c.lineTo(x0 + wig, gh.y + gh.h + 12 + len);
    c.stroke();
    c.strokeStyle = 'rgba(240,208,160,0.9)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x0, gh.y + gh.h + 12);
    c.lineTo(x0 + wig, gh.y + gh.h + 12 + len);
    c.stroke();
  }
}

function drawCup(c, p) {
  const cu = G.cup;
  const x = cu.x0 + (cu.x1 - cu.x0) * p.slide;
  const top = G.tray.y - cu.h;
  const w = cu.w;
  const path = () => {
    c.beginPath();
    c.moveTo(x - w / 2, top);
    c.lineTo(x - w * 0.4, G.tray.y - 2);
    c.lineTo(x + w * 0.4, G.tray.y - 2);
    c.lineTo(x + w / 2, top);
    c.closePath();
  };
  path();
  c.fillStyle = '#f4efe4';
  c.fill();
  if (p.fill > 0.01) {
    c.save();
    path();
    c.clip();
    // The crema rises quickly, then settles, so the middle still is never only a sliver.
    const lvl = G.tray.y - 6 - cu.h * 0.68 * Math.pow(p.fill, 0.45);
    c.fillStyle = '#b06a32';
    c.fillRect(x - w / 2, lvl, w, G.tray.y - lvl);
    // Tiger-stripe crema: pale and dark bands falling through the cup, building as it fills.
    const bands = CREMA.length;
    const bw = w / bands;
    for (let i = 0; i < bands; i++) {
      if (i / bands > p.fill * 6) break;
      c.fillStyle = CREMA[i];
      c.globalAlpha = 0.6;
      c.fillRect(x - w / 2 + bw * i, lvl, bw * 0.62, G.tray.y - lvl);
    }
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(95,48,22,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, lvl + cu.h * 0.16, w * 0.34, 0.2, Math.PI - 0.2);
    c.stroke();
    c.beginPath();
    c.arc(x, lvl + cu.h * 0.42, w * 0.3, 0.3, Math.PI - 0.3);
    c.stroke();
    c.restore();
  }
  path();
  c.strokeStyle = 'rgba(32,24,18,0.85)';
  c.lineWidth = 2.5;
  c.stroke();
  c.beginPath();
  c.arc(x + w * 0.56, top + cu.h * 0.34, w * 0.16, -0.9, 1.6);
  c.strokeStyle = 'rgba(32,24,18,0.85)';
  c.lineWidth = 6;
  c.stroke();
  c.beginPath();
  c.moveTo(x - w / 2, top);
  c.lineTo(x + w / 2, top);
  c.strokeStyle = '#d8d2c4';
  c.lineWidth = 3;
  c.stroke();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const p = pose;
  // Tiger-stripe leading edge of the reveal: thin crema bands (rust, tan, cream) like the
  // striped plate, each ending in a rounded tip, staggered down the height so the front
  // reads as one wet wave advancing from the left. No square ends, no block steps.
  if (p.wipe > 0.001 && p.wipe < 0.999) {
    const e = p.wipe * W * 1.01;
    const sh = Math.max(8, H / 58); // fine stripe pitch, far too thin to read as blocks
    const rows = Math.ceil(H / sh);
    for (let s = 0; s <= rows; s++) {
      const y0 = s * sh;
      const y1 = Math.min(H, y0 + sh + 1); // 1px lap so no dark sliver shows between bands
      const tip = e + 26 + Math.sin(s * 0.52 + 1.1) * 15 + Math.sin(s * 1.31 + 0.4) * 5;
      const back = e - 118 + Math.sin(s * 0.83 + 0.9) * 12;
      ctx.fillStyle = STRIPE[s % STRIPE.length];
      ctx.beginPath();
      ctx.moveTo(back, y0);
      ctx.lineTo(tip, y0);
      ctx.bezierCurveTo(tip + sh * 0.85, y0, tip + sh * 0.85, y1, tip, y1); // clean rounded end
      ctx.lineTo(back, y1);
      ctx.closePath();
      ctx.fill();
    }
    // Soft wet sheen riding just behind the staggered tips.
    const sheen = ctx.createLinearGradient(e - 30, 0, e + 66, 0);
    sheen.addColorStop(0, 'rgba(255,240,214,0)');
    sheen.addColorStop(0.55, 'rgba(255,240,214,0.3)');
    sheen.addColorStop(1, 'rgba(255,240,214,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(e - 30, 0, 96, H);
  }
  drawMachine(ctx, p);
  drawStreams(ctx, p);
  drawCup(ctx, p);
}

const tl = gsap.timeline({ paused: true });
tl.to('.go', { autoAlpha: 0, duration: 0.22, ease: 'power1.out' }, 0.02);
tl.to(pose, { lock: 1, duration: LOCK_TIME, ease: 'power2.inOut' }, LOCK_AT);
tl.to(pose, { lever: 1, duration: LEVER_TIME, ease: 'power2.inOut' }, LEVER_AT);
tl.to('.viewB', { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_TIME, ease: 'none' }, WIPE_AT);
tl.to(pose, { wipe: 1, duration: WIPE_TIME, ease: 'none' }, WIPE_AT);
tl.to(pose, { pour: 1, duration: POUR_TIME, ease: 'power1.out' }, POUR_AT);
tl.to(pose, { fill: 1, duration: FILL_TIME, ease: 'power1.in' }, POUR_AT + 0.05);
tl.to(pose, { gauge: 1, duration: 0.6, ease: 'power2.out' }, POUR_AT + 0.05);
tl.to(pose, { lever: 0, duration: 0.45, ease: 'power2.inOut' }, 1.3);
tl.to(pose, { pour: 0, duration: 0.12, ease: 'power1.in' }, 1.38);
tl.to(pose, { gauge: 0.72, duration: 0.3, ease: 'power1.inOut' }, 1.45);
tl.to(pose, { slide: 1, duration: SLIDE_TIME, ease: 'power2.inOut' }, SLIDE_AT);
tl.to('.back', { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }, 1.6);

goBtn.addEventListener('click', () => {
  if (tl.progress() === 0) tl.play(0);
});
backBtn.addEventListener('click', () => {
  if (tl.progress() === 1) tl.reverse();
});

function frame() {
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
