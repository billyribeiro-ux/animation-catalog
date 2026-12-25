/**
 * Letter journey in postmarks. A cream airmail envelope on a walnut desk is drawn on canvas
 * as a pure function of scroll progress: the origin postmark cancels the stamp, sorter bars
 * strike at the depot, a PAR AVION label and a sack tag are tied on for the air run, and a
 * delivery postmark lands at the end.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAGES = [ // [start, end] in scroll progress, in story order
  [0.05, 0.15], // origin postmark cancels the stamp
  [0.28, 0.4], // sorter bars strike at the depot
  [0.5, 0.64], // PAR AVION label + sack tag tied on for the air run
  [0.8, 0.92], // delivery postmark lands at the door
];
const STAGE_NAMES = ['AT THE WINDOW', 'CANCELLED', 'SORTED', 'AIRBORNE', 'DELIVERED'];
const ENV_ROT = -2; // degrees the envelope sits at on the desk
const GROUND = '#251b13';
const ENV = '#f3ead3';
const VIOLET = '#6a5aa0';
const SLATE = '#33414e';
const RUST = '#a3462e';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const stageEl = document.querySelector('[data-stage]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const easeOut = (t) => 1 - (1 - t) ** 3;
const frac = (n) => n - Math.floor(n);
const jitter = (i, s) => frac(Math.abs(Math.sin(i * 127.1 + s * 311.7)) * 43758.5453);

let W = 1;
let H = 1;
let S = 1;
let cx = 0;
let cy = 0;
let vignette = null;
let pool = null;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = W >= 880;
  const envW = wide ? Math.min(W * 0.48, 620) : W * 0.86;
  S = envW / 1000;
  cx = wide ? W * 0.665 : W * 0.5;
  cy = wide ? H * 0.54 : H * 0.66;
  pool = ctx.createRadialGradient(cx, cy - 60 * S, 20, cx, cy, envW * 1.1);
  pool.addColorStop(0, 'rgba(240,214,160,0.10)');
  pool.addColorStop(1, 'rgba(240,214,160,0)');
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(14,9,6,0)');
  vignette.addColorStop(1, 'rgba(12,8,5,0.6)');
}

function arcText(text, tx, ty, r, font, colour, alpha, flip = false) {
  ctx.save();
  ctx.translate(tx, ty);
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = alpha;
  const total = ctx.measureText(text).width;
  const dir = flip ? -1 : 1;
  let a = (-dir * total) / (2 * r);
  for (const ch of text) {
    const cw = ctx.measureText(ch).width;
    a += (dir * (cw / 2)) / r;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, flip ? r : -r);
    if (flip) ctx.rotate(Math.PI);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    a += (dir * (cw / 2)) / r;
  }
  ctx.restore();
}

function wavyBar(bx, by, len, amp) {
  ctx.beginPath();
  for (let t = 0; t <= 1.001; t += 0.125) {
    const yy = by - len / 2 + len * t;
    const xx = bx + Math.sin(t * Math.PI * 3) * amp;
    if (t === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
}

function stageT(p, i) {
  return clamp01((p - STAGES[i][0]) / (STAGES[i][1] - STAGES[i][0]));
}

function draw(p) {
  const t = STAGES.map((_, i) => stageT(p, i));
  const landed = t.filter((a) => a >= 1).length;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  // Subtle physical desk drift & tilt as the letter is handled across stops.
  const rotDeg = ENV_ROT - 1.2 + p * 4.4;
  const driftX = (p - 0.5) * 14 * S;
  const driftY = Math.sin(p * Math.PI) * -10 * S;

  // Envelope shadow on the desk, aligned with the envelope's pose.
  ctx.save();
  ctx.translate(cx + driftX, cy + driftY);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(S, S);
  ctx.translate(-500, -300);
  ctx.fillStyle = 'rgba(10,6,4,0.34)';
  ctx.beginPath();
  ctx.roundRect(14, 22, 1000, 600, 20);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,6,4,0.16)';
  ctx.beginPath();
  ctx.roundRect(30, 40, 1000, 600, 22);
  ctx.fill();

  // Body.
  const body = ctx.createLinearGradient(0, 0, 0, 600);
  body.addColorStop(0, '#f6eeda');
  body.addColorStop(1, '#efe4c9');
  ctx.beginPath();
  ctx.roundRect(0, 0, 1000, 600, 18);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,95,50,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Airmail border: alternating red and blue blocks, slanted, along each edge.
  const band = (horiz, fixed0, fixed1, from, to) => {
    let k = 0;
    for (let d = from; d < to + 20; d += 26, k++) {
      ctx.fillStyle = k % 2 === 0 ? '#b8452e' : '#33548c';
      ctx.beginPath();
      if (horiz) {
        ctx.moveTo(d, fixed0);
        ctx.lineTo(d + 13, fixed0);
        ctx.lineTo(d + 13 + 15, fixed1);
        ctx.lineTo(d + 15, fixed1);
      } else {
        ctx.moveTo(fixed0, d);
        ctx.lineTo(fixed1, d + 15);
        ctx.lineTo(fixed1, d + 28);
        ctx.lineTo(fixed0, d + 13);
      }
      ctx.closePath();
      ctx.fill();
    }
  };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, 1000, 600, 18);
  ctx.clip();
  band(true, 7, 22, -20, 1000);
  band(true, 578, 593, -20, 1000);
  band(false, 7, 22, -20, 600);
  band(false, 978, 993, -20, 600);
  ctx.restore();

  // Return address.
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#4a4640';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'italic 400 21px "Lora Var"';
  ctx.fillText('Mrs E. Alderton', 92, 104);
  ctx.fillText('14 Pinner Row, Ashford', 92, 132);
  ctx.globalAlpha = 1;

  // The address: three hand-written lines on the face.
  ctx.fillStyle = '#33302b';
  ctx.textAlign = 'center';
  ctx.font = 'italic 400 34px "Lora Var"';
  ['Miss R. Calloway', '82 Beekman Place', 'New York 21, N.Y.'].forEach((line, li) => {
    ctx.save();
    ctx.translate(430, 336 + li * 44);
    ctx.rotate(((jitter(li, 7) - 0.5) * 1.6 * Math.PI) / 180);
    ctx.globalAlpha = 0.92;
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  ctx.globalAlpha = 1;

  // The stamp, perforated and cancelled by the origin postmark.
  const sx = 756;
  const sy = 62;
  const sw = 106;
  const sh = 128;
  ctx.fillStyle = '#f7f1e0';
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 6);
  ctx.fill();
  ctx.fillStyle = ENV;
  for (let px = sx + 12; px < sx + sw - 4; px += 13) {
    ctx.beginPath(); ctx.arc(px, sy, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px, sy + sh, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  for (let py = sy + 12; py < sy + sh - 4; py += 13) {
    ctx.beginPath(); ctx.arc(sx, py, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + sw, py, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2f5d58';
  ctx.fillRect(sx + 12, sy + 12, sw - 24, sh - 24);
  ctx.fillStyle = '#f7f1e0';
  const px = sx + sw / 2;
  const py = sy + 66;
  ctx.beginPath(); // fuselage
  ctx.moveTo(px, py - 30);
  ctx.lineTo(px + 5, py + 12);
  ctx.lineTo(px - 5, py + 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); // swept wings
  ctx.moveTo(px, py - 4);
  ctx.lineTo(px + 24, py + 12);
  ctx.lineTo(px + 24, py + 17);
  ctx.lineTo(px, py + 6);
  ctx.lineTo(px - 24, py + 17);
  ctx.lineTo(px - 24, py + 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); // tail
  ctx.moveTo(px, py + 12);
  ctx.lineTo(px + 9, py + 24);
  ctx.lineTo(px - 9, py + 24);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 15px "Mona Sans Var"';
  ctx.textAlign = 'left';
  ctx.fillText('1/6', sx + 16, sy + 26);
  ctx.font = '600 10px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '2px';
  ctx.fillText('AIR MAIL', px, sy + 112);
  ctx.letterSpacing = '0px';

  ctx.globalCompositeOperation = 'multiply';
  ctx.textBaseline = 'middle';

  // Stage 1: origin postmark, violet, on the stamp's lower corner. The ink is laid over the
  // stamp (not multiplied into its dark print), as a real cancel is.
  ctx.globalCompositeOperation = 'source-over';
  if (t[0] > 0) {
    const e = easeOut(t[0]);
    const a = Math.min(1, t[0] * 1.5) * 0.85;
    ctx.save();
    ctx.translate(760, 204);
    ctx.scale(1 + (1 - e) * 0.5, 1 + (1 - e) * 0.5);
    ctx.globalAlpha = a;
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 37, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = VIOLET;
    ctx.font = '700 17px "Mona Sans Var"';
    ctx.textAlign = 'center';
    ctx.fillText('14 SEP', 0, -10);
    ctx.fillText('1962', 0, 12);
    ctx.globalAlpha = 1;
    ctx.restore();
    arcText('ASHFORD', 760, 204, 48, '700 16px "Mona Sans Var"', VIOLET, a);
    arcText('KENT', 760, 204, 48, '700 15px "Mona Sans Var"', VIOLET, a, true);
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 5;
    ctx.globalAlpha = a * 0.8;
    for (let k = 0; k < 6; k++) wavyBar(832 + k * 11, 204, 92, 2.2);
    ctx.globalAlpha = 1;
  }

  ctx.globalCompositeOperation = 'multiply';

  // Stage 2: sorter bars strike across the foot of the envelope.
  if (t[1] > 0) {
    const e = easeOut(t[1]);
    const a = Math.min(1, t[1] * 1.4);
    ctx.save();
    ctx.translate(470, 490);
    ctx.scale(1 + (1 - e) * 0.3, 0.7 + e * 0.3);
    ctx.globalAlpha = a * 0.16;
    const flash = ctx.createLinearGradient(0, -42, 0, 42);
    flash.addColorStop(0, 'rgba(74,90,104,0)');
    flash.addColorStop(0.5, 'rgba(74,90,104,1)');
    flash.addColorStop(1, 'rgba(74,90,104,0)');
    ctx.fillStyle = flash;
    ctx.fillRect(-170, -42, 340, 84);
    ctx.globalAlpha = a * 0.85;
    ctx.fillStyle = SLATE;
    const widths = [7, 3, 2, 4, 7, 2, 3, 7, 4, 2, 6, 3, 2, 7, 3, 4, 2, 6];
    let bx = -170;
    for (let k = 0; bx < 160; k++) {
      ctx.fillRect(bx, -20, widths[k % widths.length], 40);
      bx += widths[k % widths.length] + 5;
    }
    for (let k = 0; k < 12; k++) ctx.fillRect(-170 + k * 14, -38, 8, 6);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Stage 3: PAR AVION label and a sack tag tied on for the air run.
  if (t[2] > 0) {
    const a3 = Math.min(1, t[2] * 1.4);
    const e3 = easeOut(t[2]);
    ctx.save();
    ctx.translate(635, 272);
    ctx.rotate((2 * Math.PI) / 180);
    ctx.scale(1 + (1 - e3) * 0.4, 1 + (1 - e3) * 0.4);
    ctx.globalAlpha = a3;
    ctx.fillStyle = '#f8f4e6';
    ctx.fillRect(-75, -22, 150, 44);
    ctx.strokeStyle = '#33548c';
    ctx.lineWidth = 4;
    ctx.strokeRect(-75, -22, 150, 44);
    ctx.fillStyle = '#b8452e';
    ctx.fillRect(-70, -16, 5, 32);
    ctx.fillStyle = '#33548c';
    ctx.fillRect(-62, -16, 5, 32);
    ctx.font = '700 17px "Mona Sans Var"';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '3px';
    ctx.fillText('PAR AVION', 8, 1);
    ctx.letterSpacing = '0px';
    ctx.restore();

    ctx.save();
    ctx.translate(110, 210);
    ctx.rotate(((-6 - (1 - e3) * 18) * Math.PI) / 180);
    ctx.globalAlpha = a3;
    ctx.strokeStyle = 'rgba(140,100,60,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(14, -44, 76, -80);
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,26,12,0.22)';
    ctx.beginPath();
    ctx.roundRect(-14, -22, 150, 56, 7);
    ctx.fill();
    ctx.fillStyle = '#e6d2a2';
    ctx.beginPath();
    ctx.roundRect(-18, -28, 150, 56, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,20,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d9c290';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#251b13';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3820';
    ctx.textAlign = 'center';
    ctx.font = '700 15px "Mona Sans Var"';
    ctx.fillText('VIA AIR MAIL', 57, -7);
    ctx.font = 'italic 400 13px "Lora Var"';
    ctx.fillText('to New York, N.Y.', 57, 14);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Stage 4: the delivery postmark, rust, lands in the clear corner.
  if (t[3] > 0) {
    const e = easeOut(t[3]);
    const a = Math.min(1, t[3] * 1.5) * 0.85;
    ctx.save();
    ctx.translate(185, 486);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.scale(1 + (1 - e) * 0.5, 1 + (1 - e) * 0.5);
    ctx.globalAlpha = a;
    ctx.strokeStyle = RUST;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = RUST;
    ctx.font = '700 15px "Mona Sans Var"';
    ctx.textAlign = 'center';
    ctx.fillText('18 SEP', 0, -8);
    ctx.fillText('1962', 0, 11);
    ctx.globalAlpha = 1;
    ctx.restore();
    arcText('NEW YORK', 185, 486, 41, '700 14px "Mona Sans Var"', RUST, a);
    arcText('G.P.O.', 185, 486, 41, '700 13px "Mona Sans Var"', RUST, a, true);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();

  // Readouts derive from the same landed state the drawing shows.
  if (countEl) countEl.textContent = String(landed);
  if (stageEl) stageEl.textContent = STAGE_NAMES[landed];
  if (fillEl) fillEl.style.transform = `scaleX(${p})`;

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: 0.8 },
  onUpdate() { draw(state.p); },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
layout();
draw(0);

Promise.all([
  document.fonts.load('700 20px "Mona Sans Var"'),
  document.fonts.load('600 12px "Mona Sans Var"'),
  document.fonts.load('italic 400 20px "Lora Var"'),
]).then(() => draw(state.p)).catch(() => {});
