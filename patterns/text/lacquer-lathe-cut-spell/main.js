/**
 * Lacquer lathe cut spell. A black lacquer master disc is drawn on a 2D canvas. Scroll
 * feeds the blank disc under a cutting stylus that engraves the headline as a spiral of
 * V-grooves from the rim inward; the groove walls catch the light and the letters shimmer
 * through the spiral, and once the cut ends the head lifts and the word plays back.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the lathe lags behind the scroll
const TURNS = 30; // groove revolutions from rim to run-out
const CUT_IN = 0.08; // scroll progress where the stylus engages
const CUT_OUT = 0.86; // progress where the cut is done and the head lifts
const WORD = 'ANALOG'; // the headline engraved in the groove
const WORD_SPAN = 1.4; // engraved word width, shares of the disc radius
// ---------------------------------------------------------------------------------------------

const state = { p: 0 };
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
let vw = 1;
let vh = 1;
let R = 200;
let cx = 0;
let cy = 0;
let rOuter = 0;
let rInner = 0;
let railY = 0;

// The groove spiral is drawn to this offscreen layer; the word is then painted over it with
// source-atop, so letters exist only where groove walls have been cut.
const layer = document.createElement('canvas');
const lctx = layer.getContext('2d');
const layerGold = document.createElement('canvas');
const gctx = layerGold.getContext('2d');
let wordReady = false;
let wordFontPx = 100;

function measureWord() {
  lctx.font = '700 200px "Mona Sans Var", sans-serif';
  const w200 = lctx.measureText(WORD).width || 1;
  wordFontPx = Math.max(40, Math.round((200 * (WORD_SPAN * R)) / w200));
  wordReady = true;
}

function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  R = Math.min(vh * 0.375, vw * 0.21);
  cx = vw * 0.64;
  cy = vh * 0.56;
  rOuter = R * 0.94;
  rInner = R * 0.36;
  railY = cy - R - 36;
  const side = Math.ceil(R * 2 + 12);
  layer.width = side;
  layer.height = side;
  layerGold.width = side;
  layerGold.height = side;
  if (wordReady) measureWord();
}
window.addEventListener('resize', resize);
resize();
document.fonts.load('700 200px "Mona Sans Var"').then(measureWord).catch(() => {});
document.fonts.ready.then(() => {
  if (!wordReady) measureWord();
});

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);

function draw() {
  const p = state.p;
  const cutT = seg(p, CUT_IN, CUT_OUT);
  const labelSpin = cutT * 11.37 * Math.PI * 2; // non-integer turns: the label sits differently at every stop
  const lift = smooth(seg(p, CUT_OUT, Math.min(1, CUT_OUT + 0.05)));
  const playing = cutT >= 1;

  // studio ground and lamp
  ctx.fillStyle = '#211510';
  ctx.fillRect(0, 0, vw, vh);
  const lamp = ctx.createRadialGradient(vw * 0.24, vh * 0.18, 30, vw * 0.24, vh * 0.18, Math.max(vw, vh) * 0.62);
  lamp.addColorStop(0, 'rgba(216, 160, 88, 0.22)');
  lamp.addColorStop(1, 'rgba(216, 160, 88, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, vw, vh);
  ctx.fillStyle = 'rgba(12, 7, 4, 0.5)';
  ctx.fillRect(0, vh * 0.88, vw, vh * 0.12);

  // platter
  ctx.fillStyle = '#15110d';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#a3803e';
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + 0.4;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // the lacquer
  ctx.fillStyle = '#0d0c0e';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  const sheen = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx - R * 0.2, cy - R * 0.25, R * 1.25);
  sheen.addColorStop(0, 'rgba(255, 240, 214, 0.12)');
  sheen.addColorStop(0.5, 'rgba(255, 240, 214, 0.03)');
  sheen.addColorStop(1, 'rgba(255, 240, 214, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 208, 150, 0.09)';
  ctx.lineWidth = 1.2;
  [rOuter + 8, rOuter + 14].forEach((rr) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // freshly cut lacquer gleams: a warm sheen across the band cut so far
  if (cutT > 0.001) {
    const cutR = rOuter + (rInner - rOuter) * cutT;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.arc(cx, cy, cutR, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(255, 228, 178, 0.15)';
    ctx.fill();
  }

  // engraved groove spiral, tip always under the stylus, word shining in its walls
  if (cutT > 0.001) {
    const S = layer.width;
    lctx.clearRect(0, 0, S, S);
    lctx.beginPath();
    const steps = 820;
    for (let k = 0; k <= steps; k++) {
      const s2 = (k / steps) * cutT;
      const phi = -Math.PI / 2 + (cutT - s2) * TURNS * Math.PI * 2;
      const rr = rOuter + (rInner - rOuter) * s2;
      const x = R + 6 + Math.cos(phi) * rr;
      const y = R + 6 + Math.sin(phi) * rr;
      if (k === 0) lctx.moveTo(x, y);
      else lctx.lineTo(x, y);
    }
    lctx.strokeStyle = '#f0d6a0';
    lctx.lineWidth = 1.7;
    lctx.stroke();
    ctx.globalAlpha = 0.32;
    ctx.drawImage(layer, cx - R - 6, cy - R - 6);
    ctx.globalAlpha = 1;
    // the word: gold, but only where groove walls have been cut
    if (wordReady) {
      const bandMid = (rOuter + rInner) * 0.5;
      const SG = layerGold.width;
      gctx.clearRect(0, 0, SG, SG);
      gctx.drawImage(layer, 0, 0);
      gctx.globalCompositeOperation = 'source-in';
      gctx.fillStyle = '#f3ca74';
      gctx.fillRect(0, 0, SG, SG);
      gctx.globalCompositeOperation = 'destination-in';
      gctx.font = '700 ' + wordFontPx + 'px "Mona Sans Var", sans-serif';
      gctx.textAlign = 'center';
      gctx.textBaseline = 'middle';
      gctx.fillText(WORD, R + 6, R + 6 - bandMid);
      gctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(layerGold, cx - R - 6, cy - R - 6);
    }
  }

  // centre label, spinning with the cut
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(labelSpin);
  const labR = R * 0.27;
  ctx.fillStyle = '#efe4cc';
  ctx.beginPath();
  ctx.arc(0, 0, labR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 96, 52, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, labR - 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4a3a24';
  ctx.textAlign = 'center';
  ctx.font = '500 ' + Math.round(11 * (R / 268)) + 'px ui-monospace, Menlo, monospace';
  ctx.fillText('33 RPM · SIDE A', 0, -20);
  ctx.font = '700 ' + Math.round(14 * (R / 268)) + 'px "Mona Sans Var", sans-serif';
  ctx.fillText('MASTER', 0, 20);
  ctx.fillStyle = '#0d0c0e';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c59a4a';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'left';

  // lathe bridge, carriage and cutting head
  const tipR = rOuter + (rInner - rOuter) * cutT;
  const tipY = cy - tipR - 20 - lift * 18;
  const railW = vw - (cx - 54) - 26;
  ctx.fillStyle = '#241b12';
  ctx.fillRect(cx - 54, railY, railW, 18);
  ctx.fillStyle = 'rgba(216, 160, 88, 0.35)';
  ctx.fillRect(cx - 54, railY, railW, 2);
  ctx.fillStyle = '#1d1610';
  ctx.fillRect(vw - 58, railY, 26, vh * 0.9 - railY);
  ctx.fillStyle = '#2c2115';
  ctx.fillRect(cx - 34, railY - 8, 68, 34);
  ctx.strokeStyle = 'rgba(216, 160, 88, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 34, railY - 8, 68, 34);
  ctx.strokeStyle = 'rgba(190, 150, 90, 0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 34, railY + 4);
  ctx.quadraticCurveTo(cx + 150, railY - 20, vw - 90, railY - 8);
  ctx.stroke();
  ctx.fillStyle = '#241b12';
  ctx.fillRect(cx - 5, railY + 26, 10, Math.max(4, tipY - 40 - railY));
  ctx.fillStyle = '#33271a';
  ctx.fillRect(cx - 16, tipY - 14, 32, 26);
  ctx.strokeStyle = 'rgba(216, 160, 88, 0.5)';
  ctx.strokeRect(cx - 16, tipY - 14, 32, 26);
  ctx.beginPath();
  ctx.moveTo(cx - 6, tipY + 12);
  ctx.lineTo(cx + 6, tipY + 12);
  ctx.lineTo(cx, tipY + 20);
  ctx.closePath();
  ctx.fillStyle = '#cfe6ef';
  ctx.fill();

  // lacquer swarf curling off the sapphire while the cut runs
  if (cutT > 0.001 && !playing) {
    const sy2 = cy - tipR;
    ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, sy2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 176, 106, 0.75)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 5; k++) {
      const ph = cutT * 60 + k * 1.9;
      ctx.globalAlpha = 0.8 - k * 0.14;
      ctx.beginPath();
      ctx.arc(cx + 14 + k * 9, sy2 - 4 - (k % 3) * 4 + Math.sin(ph) * 3, 3 + k * 0.7, ph, ph + 2.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // readouts
  const phase = playing ? 'PLAYBACK' : cutT > 0.001 ? 'CUTTING' : 'BLANK · READY';
  chipEl.textContent = phase + ' · STYLUS ' + String(Math.round(cutT * 100)).padStart(3, '0');
  readoutEl.textContent = String(Math.round(cutT * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + p + ')';
}

const caps = Array.from(document.querySelectorAll('[data-caption]'));
gsap.set(caps[0], { autoAlpha: 1 });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
tl.to(caps[0], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.16);
tl.fromTo(caps[1], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.26);
tl.to(caps[1], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.7);
tl.fromTo(caps[2], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.8);

function frame() {
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
