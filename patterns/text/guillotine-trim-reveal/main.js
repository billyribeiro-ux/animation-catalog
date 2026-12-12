/**
 * Guillotine trim reveal. A ream of fresh-printed sheets sits under a guillotine, every
 * sheet misaligned and the printed wrapper out of register. Scroll seats the clamp, drops
 * the blade, shears the ragged protrusions off in a flight of paper slivers, and the
 * wrapper settles into perfect register on the flush block.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the mechanism lags behind the scroll
const SHEETS = 24; // sheets drawn in the ream
const STACK_W = 0.305; // ream face width, share of viewport width
const STACK_H = 0.335; // ream face height, share of viewport height
const CLAMP_IN = 0.18; // progress where the clamp starts to descend
const CLAMP_DOWN = 0.32; // progress where it seats on the stack
const BLADE_DROP0 = 0.4; // progress where the blade starts to fall
const BLADE_CUT = 0.58; // progress where the edge reaches the bed
const BLADE_HOLD = 0.68; // progress where the blade starts to lift
const BLADE_UP = 0.8; // progress where it is parked again
const REG0 = 0.56; // progress where the print snaps toward register
const REG1 = 0.64; // progress where it sits in perfect register
const MASTHEAD = 'THE REGISTER';
// ---------------------------------------------------------------------------------------------

const state = { p: 0 };
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
let vw = 1;
let vh = 1;

function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const eR = Array.from({ length: SHEETS }, () => 4 + rand() * 22);
const eL = Array.from({ length: SHEETS }, () => 2 + rand() * 8);
const sliverTilt = Array.from({ length: SHEETS }, () => (rand() - 0.5) * 2.4);

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function draw() {
  const p = state.p;
  const r = smooth(seg(p, REG0, REG1));
  const u = 1 - r; // how far out of register everything still is
  const s = vw / 1280;
  const x0 = vw * 0.461;
  const sW = STACK_W * vw;
  const y0 = vh * 0.397;
  const sH = STACK_H * vh;
  const y1 = y0 + sH;
  const deckY = y1 + 2;

  ctx.fillStyle = '#f4f1e9';
  ctx.fillRect(0, 0, vw, vh);

  // shadow and deck
  ctx.fillStyle = 'rgba(23, 20, 15, 0.14)';
  ctx.beginPath();
  ctx.ellipse(x0 + sW * 0.5, deckY + 6, sW * 0.64, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3f43';
  ctx.fillRect(vw * 0.055, deckY, vw * 0.89, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(vw * 0.055, deckY, vw * 0.89, 2);
  ctx.fillStyle = '#b8401f';
  ctx.fillRect(vw * 0.055, deckY + 14, vw * 0.89, 6);

  // guides and crossbeam
  const gy0 = y0 - 206;
  ctx.fillStyle = '#4a5054';
  ctx.fillRect(x0 - 70, gy0, 16, deckY - gy0);
  ctx.fillRect(x0 + sW + 54, gy0, 16, deckY - gy0);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x0 - 70, gy0, 3, deckY - gy0);
  ctx.fillRect(x0 + sW + 54, gy0, 3, deckY - gy0);
  ctx.fillStyle = '#31363a';
  ctx.fillRect(x0 - 78, y0 - 238, sW + 174, 32);
  ctx.fillStyle = '#565d61';
  for (let k = 0; k <= 5; k++) {
    ctx.beginPath();
    ctx.arc(x0 - 58 + (k * (sW + 140)) / 5, y0 - 222, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = p < BLADE_DROP0 ? '#8b9094' : p < REG1 ? '#ff5a2e' : '#3fae6a';
  ctx.beginPath();
  ctx.arc(x0 + sW + 78, y0 - 222, 5, 0, Math.PI * 2);
  ctx.fill();

  // the ragged sheets, each sticking out on its own side until the cut
  const sheetH = sH / SHEETS;
  for (let i = 0; i < SHEETS; i++) {
    ctx.fillStyle = i % 2 ? '#f8f5ec' : '#fdfbf4';
    ctx.fillRect(x0 - eL[i] * u * s, y0 + i * sheetH, sW + (eL[i] + eR[i]) * u * s, sheetH + 0.6);
  }

  // the printed wrapper, tilted and ghosted until it snaps into register
  ctx.save();
  ctx.translate(x0 + sW * 0.5, y0 + sH * 0.5);
  ctx.rotate(0.021 * u);
  ctx.translate(9 * u * s, 5 * u * s);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(-sW * 0.5, -sH * 0.5, sW, sH);
  ctx.strokeStyle = 'rgba(23, 20, 15, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-sW * 0.5 + 0.5, -sH * 0.5 + 0.5, sW - 1, sH - 1);
  const mhSize = Math.round(44 * s);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (u > 0.03) {
    ctx.fillStyle = 'rgba(116, 165, 156, 0.55)';
    ctx.font = '700 ' + mhSize + 'px "Mona Sans Var", sans-serif';
    ctx.fillText(MASTHEAD, -sW * 0.5 + 26 + 7 * u, -sH * 0.5 + 66 + 4 * u);
  }
  ctx.fillStyle = '#1b1610';
  ctx.font = '700 ' + mhSize + 'px "Mona Sans Var", sans-serif';
  ctx.fillText(MASTHEAD, -sW * 0.5 + 26, -sH * 0.5 + 66);
  ctx.fillStyle = '#c23a1d';
  ctx.fillRect(-sW * 0.5 + 26, -sH * 0.5 + 80, sW - 52, 4);
  ctx.fillStyle = '#a04b2f';
  ctx.font = '500 ' + Math.round(12 * s) + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('VOL. MMXXVI · FRESH INK · № 1,248', -sW * 0.5 + 26, -sH * 0.5 + 104);
  ctx.fillStyle = '#d9d1bd';
  for (let b = 0; b < 3; b++) {
    ctx.fillRect(-sW * 0.5 + 26, -sH * 0.5 + 128 + b * 24, (sW - 52) * (b === 2 ? 0.62 : 1), 9);
  }
  ctx.strokeStyle = '#c23a1d';
  ctx.lineWidth = 2;
  const corners = [
    [-sW * 0.5 + 16, -sH * 0.5 + 16],
    [sW * 0.5 - 16, -sH * 0.5 + 16],
    [-sW * 0.5 + 16, sH * 0.5 - 16],
    [sW * 0.5 - 16, sH * 0.5 - 16],
  ];
  corners.forEach((c2) => {
    ctx.beginPath();
    ctx.moveTo(c2[0] - 7, c2[1]);
    ctx.lineTo(c2[0] + 7, c2[1]);
    ctx.moveTo(c2[0], c2[1] - 7);
    ctx.lineTo(c2[0], c2[1] + 7);
    ctx.stroke();
  });
  ctx.restore();

  // the sheared face catches the light once the cut is done
  if (r > 0.05) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.85 * r).toFixed(3) + ')';
    ctx.fillRect(x0 + sW - 1, y0, 3, sH);
    ctx.fillStyle = 'rgba(210, 200, 180, ' + (0.5 * r).toFixed(3) + ')';
    ctx.fillRect(x0 - 2, y0, 2, sH);
  }

  // clamp
  const clampQ = smooth(seg(p, CLAMP_IN, CLAMP_DOWN));
  const clampBack = smooth(seg(p, BLADE_HOLD + 0.02, BLADE_UP));
  const yc = lerp(lerp(y0 - 46, y0 - 10, clampQ), y0 - 46, clampBack);
  ctx.fillStyle = '#6a564a';
  ctx.fillRect(x0 + 56, gy0 + 32, 6, yc - gy0 - 32);
  ctx.fillRect(x0 + sW - 62, gy0 + 32, 6, yc - gy0 - 32);
  ctx.fillStyle = '#c23a1d';
  ctx.fillRect(x0 + 14, yc, sW - 28, 14);
  ctx.fillStyle = '#8f2712';
  ctx.fillRect(x0 + 14, yc + 14, sW - 28, 3);

  // blade
  const raised = y0 - 118;
  const cutY = y1 + 6;
  let yb = raised;
  if (p >= BLADE_DROP0 && p < BLADE_CUT) {
    const q2 = seg(p, BLADE_DROP0, BLADE_CUT);
    yb = lerp(raised, cutY, q2 * q2);
  } else if (p >= BLADE_CUT && p < BLADE_HOLD) {
    yb = cutY;
  } else if (p >= BLADE_HOLD) {
    yb = lerp(cutY, raised, smooth(seg(p, BLADE_HOLD, BLADE_UP)));
  }
  const bx0 = x0 - 64;
  const bx1 = x0 + sW + 64;
  ctx.fillStyle = '#565d61';
  ctx.fillRect(bx0 + 4, yb - 98, 12, 22);
  ctx.fillRect(bx1 - 16, yb - 98, 12, 22);
  const steel = ctx.createLinearGradient(0, yb - 90, 0, yb - 12);
  steel.addColorStop(0, '#e9ecec');
  steel.addColorStop(0.7, '#b9c0c3');
  steel.addColorStop(1, '#989fa3');
  ctx.fillStyle = steel;
  ctx.fillRect(bx0, yb - 90, bx1 - bx0, 78);
  ctx.beginPath();
  ctx.moveTo(bx0, yb - 12);
  ctx.lineTo(bx1, yb - 12);
  ctx.lineTo(bx1 - 6, yb);
  ctx.lineTo(bx0 + 6, yb);
  ctx.closePath();
  ctx.fillStyle = '#cfd6d9';
  ctx.fill();
  ctx.fillStyle = '#f7f9f9';
  ctx.fillRect(bx0 + 6, yb - 2, bx1 - bx0 - 12, 2);
  if (p > BLADE_DROP0 && p < BLADE_CUT) {
    ctx.fillStyle = 'rgba(23, 20, 15, 0.12)';
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(bx0 + 60 + (k * (bx1 - bx0 - 120)) / 3, yb - 150, 3, 44);
    }
  }

  // paper slivers fly as the edge passes each sheet
  for (let i = 0; i < SHEETS; i += 2) {
    const yS = y0 + (i + 0.5) * sheetH;
    const tS = Math.sqrt(Math.max(0, (yS - raised) / (cutY - raised)));
    const pS = BLADE_DROP0 + (BLADE_CUT - BLADE_DROP0) * tS;
    const q3 = seg(p, pS + 0.02, pS + 0.17);
    if (q3 <= 0 || q3 >= 1) continue;
    ctx.save();
    ctx.translate(x0 + sW + eR[i] * s + (150 + 40 * q3) * q3 * s, yS - 40 * q3 + 110 * q3 * q3);
    ctx.rotate(q3 * sliverTilt[i]);
    ctx.globalAlpha = 1 - q3;
    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(-14, -5, 28, 10);
    ctx.strokeStyle = 'rgba(23, 20, 15, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-14.5, -5.5, 29, 11);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // readouts
  const phase =
    p < CLAMP_IN ? 'SET · BLADE UP'
    : p < BLADE_DROP0 ? 'CLAMP DOWN'
    : p < BLADE_CUT ? 'BLADE FALLING'
    : p < REG1 ? 'SHEARING'
    : 'TRUE EDGE';
  chipEl.textContent = phase + ' · ' + (r * 0.8).toFixed(2) + ' MM';
  readoutEl.textContent = String(Math.round(seg(p, BLADE_DROP0, BLADE_CUT) * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + p + ')';
}

const caps = Array.from(document.querySelectorAll('[data-caption]'));
gsap.set(caps[0], { autoAlpha: 1 });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
tl.to(caps[0], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.14);
tl.fromTo(caps[1], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.24);
tl.to(caps[1], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.68);
tl.fromTo(caps[2], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.78);

function frame() {
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
