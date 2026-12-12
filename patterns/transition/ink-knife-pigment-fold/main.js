/**
 * Ink knife transition. A steel ink knife slaps and folds pigment on a glass slab in a
 * four-beat rhythm while the base ink warms toward the brand colour with glossy swirls;
 * the mixed ink then floods the viewport and washes out to reveal the next page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAPS = 4; // slap-and-fold beats before the flood
const MIX = 0.8; // seconds of folding
const FLOOD_AT = 0.9; // moment the ink breaks the slab and floods
const SETTLE_AT = 2.2; // moment the wash thins to reveal the next page
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

const mixColour = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const css = (c, alpha = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
const INK = [26, 20, 16];
const BRAND = [200, 69, 31];

const fx = { mix: 0, flood: 0, reveal: 0, scene: 1 };
let t0 = -1; // wall-clock ms timestamp of the click; the slab scene is a pure function of it

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
function readClock(now) {
  const tp = t0 < 0 ? 0 : (now - t0) / 1000;
  const mixF = clamp01(tp / MIX);
  const floodF = clamp01((tp - FLOOD_AT) / 1.3);
  const revealF = clamp01((tp - SETTLE_AT) / 0.4);
  const sceneF = 1 - clamp01((tp - FLOOD_AT) / 0.45);
  fx.mix = mixF;
  fx.flood = floodF * floodF;
  fx.reveal = revealF * revealF * (3 - 2 * revealF);
  fx.scene = sceneF;
}

function slabGeom() {
  return { x: W * 0.56, y: H * 0.3, w: W * 0.36, h: H * 0.52 };
}
function inkGeom(slab) {
  return { x: slab.x + slab.w * 0.4, y: slab.y + slab.h * 0.52 };
}

function knifePose(p, slab, ink) {
  const rest = { x: slab.x + slab.w * 0.52, y: slab.y + slab.h - 30, rot: -0.05, dip: 0 };
  const scaled = Math.min(Math.max(p, 0) * SLAPS, SLAPS);
  const k = Math.min(SLAPS - 1, Math.floor(scaled));
  const l = scaled - k;
  const dir = k % 2 === 0 ? 1 : -1;
  const dip = Math.sin(Math.min(1, l) * Math.PI);
  const beat = {
    x: ink.x + dir * (l - 0.5) * slab.w * 0.62,
    y: ink.y - H * 0.09 + dip * H * 0.06,
    rot: -0.62 + dip * 0.8,
    dip,
  };
  if (k === 0) {
    const f = Math.min(1, l / 0.3);
    const e = f * f * (3 - 2 * f);
    return {
      x: rest.x + (beat.x - rest.x) * e,
      y: rest.y + (beat.y - rest.y) * e,
      rot: rest.rot + (beat.rot - rest.rot) * e,
      dip: dip * e,
    };
  }
  return beat;
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  readClock(now);
  const slab = slabGeom();
  const ink = inkGeom(slab);
  const pose = knifePose(fx.mix, slab, ink);

  if (fx.scene > 0.01) {
    ctx.globalAlpha = fx.scene;
    ctx.save();
    ctx.shadowColor = 'rgba(30, 20, 10, 0.35)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.beginPath();
    ctx.roundRect(slab.x, slab.y, slab.w, slab.h, 18);
    ctx.fillStyle = 'rgba(250, 248, 244, 0.62)';
    ctx.fill();
    ctx.restore();
    const sheen = ctx.createLinearGradient(slab.x, slab.y, slab.x + slab.w, slab.y + slab.h);
    sheen.addColorStop(0.25, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.3)');
    sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.roundRect(slab.x, slab.y, slab.w, slab.h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(slab.x + 1, slab.y + 1, slab.w - 2, slab.h - 2, 18);
    ctx.stroke();

    const col = mixColour(INK, BRAND, fx.mix * 0.9);
    const r = W * 0.042 * (1 + 0.8 * fx.mix);
    ctx.fillStyle = 'rgba(30, 20, 10, 0.16)';
    ctx.beginPath();
    ctx.ellipse(ink.x, ink.y + r * 0.9, r * 1.3, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(ink.x, ink.y);
    ctx.scale(1 + pose.dip * 0.28, 1 - pose.dip * 0.2);
    ctx.fillStyle = css(col);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    const ar = W * 0.026 * (1 - fx.mix * 0.85);
    if (ar > 1) {
      ctx.beginPath();
      ctx.arc(r * (1.5 - fx.mix * 1.2), -r * 0.5, ar, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = css(mixColour(INK, [235, 120, 70], fx.mix));
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.globalAlpha = fx.scene * 0.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.42 + i * 0.2), fx.mix * 5 + i * 2.1, fx.mix * 5 + i * 2.1 + 2.3);
      ctx.stroke();
    }
    ctx.globalAlpha = fx.scene;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.3, r * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.rot);
    const len = W * 0.19;
    const th = 10;
    ctx.shadowColor = 'rgba(20, 12, 6, 0.4)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    const steel = ctx.createLinearGradient(0, -th, 0, th);
    steel.addColorStop(0, '#e9eef1');
    steel.addColorStop(0.5, '#b7c0c7');
    steel.addColorStop(1, '#78838c');
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -th / 2, len, th, th / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#2d2a28';
    ctx.beginPath();
    ctx.roundRect(len * 0.18, -th * 0.75, len * 0.34, th * 1.5, 4);
    ctx.fill();
    ctx.fillStyle = '#d8b04a';
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const fa = Math.min(1, fx.flood * 3.2) * (1 - fx.reveal);
  if (fa > 0.01) {
    const cx = ink.x;
    const cy = ink.y;
    const far = Math.max(
      Math.hypot(cx, cy),
      Math.hypot(W - cx, cy),
      Math.hypot(cx, H - cy),
      Math.hypot(W - cx, H - cy)
    );
    const R = far * 1.04 * fx.flood;
    const core = mixColour(INK, [236, 122, 66], 0.8);
    const mid = mixColour(INK, BRAND, 0.62);
    const edge = mixColour(INK, BRAND, 0.4);
    for (let i = 0; i < 6; i++) {
      const rr = R * (0.82 + 0.16 * Math.sin(i * 2.7 + 1.3));
      const g = ctx.createRadialGradient(cx, cy, rr * 0.12, cx, cy, rr);
      g.addColorStop(0, css(core, fa * 0.95));
      g.addColorStop(0.7, css(mid, fa));
      g.addColorStop(1, css(edge, fa));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(i * 3.3) * R * 0.18, cy + Math.cos(i * 2.9) * R * 0.18, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255, 226, 200, ${0.3 * fa})`;
    ctx.lineWidth = W * 0.01;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.3 + i * 0.16), now * 0.0006 + i * 1.7, now * 0.0006 + i * 1.7 + 1.5);
      ctx.stroke();
    }
  }
}

function stage() {
  t0 = -1;
  gsap.set(viewA, { autoAlpha: 1 });
  gsap.set(viewB, { autoAlpha: 0, y: 24 });
}
stage();

const tl = gsap.timeline({ paused: true });
tl.to(viewA, { autoAlpha: 0, duration: 0.26, ease: 'power1.in' }, FLOOD_AT - 0.06);
tl.fromTo(viewB, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, SETTLE_AT);

document.querySelector('[data-go]').addEventListener('click', () => {
  t0 = performance.now();
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  stage();
});

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
