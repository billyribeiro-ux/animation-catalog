/**
 * Shredder transition. The draft page is painted to an offscreen canvas and sliced into
 * vertical strips; on click the strips feed up into a shredder slot at the top of the
 * screen, the shreds flutter back down over the cleared memo behind, and the records-room
 * view ends the sequence. A restore control brings the draft back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 16;
const FEED_TIME = 0.55; // seconds one strip takes to feed in
const STRIP_STAGGER = 0.024; // seconds between neighbouring strips
const CONFETTI_PER_STRIP = 4;
const PAPER_W = 0.62; // paper width as a fraction of the viewport
const PAPER_H = 0.66; // paper height as a fraction of the viewport
const SLOT_H = 84; // height of the shredder bar
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-paper]');
const ctx = canvas.getContext('2d');
const shredBtn = document.querySelector('[data-shred]');
const restoreBtn = document.querySelector('[data-restore]');
const finalView = document.querySelector('[data-final]');
const doc = document.createElement('canvas');
const docCtx = doc.getContext('2d');

let W = 1;
let H = 1;
let dpr = 1;
const rect = { x: 0, y: 0, w: 0, h: 0 };
let strips = [];
const confetti = [];
let t0 = -1;

function makeStrips() {
  strips = [];
  const sw = rect.w / STRIPS;
  for (let i = 0; i < STRIPS; i++) {
    strips.push({
      i,
      w: sw,
      delay: i * STRIP_STAGGER + Math.random() * 0.012,
      rot: (Math.random() - 0.5) * 0.06,
      spawned: false,
    });
  }
}

function wrapLine(text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (docCtx.measureText(test).width > maxW && line) {
      docCtx.fillText(line, x, y);
      y += lh;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) docCtx.fillText(line, x, y);
  return y + lh;
}

function renderDoc() {
  const w = rect.w;
  const h = rect.h;
  doc.width = Math.round(w * dpr);
  doc.height = Math.round(h * dpr);
  docCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const ink = '#262014';
  const faded = '#8a8066';
  const rule = 'rgba(120, 106, 78, 0.35)';
  docCtx.fillStyle = '#f8f3e7';
  docCtx.fillRect(0, 0, w, h);
  docCtx.strokeStyle = 'rgba(120, 106, 78, 0.5)';
  docCtx.lineWidth = 1;
  docCtx.strokeRect(0.5, 0.5, w - 1, h - 1);
  docCtx.fillStyle = faded;
  docCtx.font = '500 11px "Mona Sans Var", Inter, sans-serif';
  docCtx.letterSpacing = '2px';
  docCtx.fillText('INTERNAL MEMO — DRAFT v1', 44, 42);
  docCtx.textAlign = 'right';
  docCtx.fillText('BUREAU RECORDS · NO 114-B', w - 44, 42);
  docCtx.textAlign = 'left';
  docCtx.strokeStyle = rule;
  docCtx.beginPath();
  docCtx.moveTo(44, 58);
  docCtx.lineTo(w - 44, 58);
  docCtx.stroke();
  docCtx.fillStyle = ink;
  docCtx.font = '600 30px "Lora Var", Georgia, serif';
  docCtx.letterSpacing = '0px';
  docCtx.fillText('On the question of the east stairwell', 44, 102);
  docCtx.font = '500 11px "Mona Sans Var", Inter, sans-serif';
  docCtx.letterSpacing = '1.5px';
  docCtx.fillStyle = faded;
  docCtx.fillText('TO — ALL STAFF', 44, 134);
  docCtx.fillText('FROM — R. MERCER, FACILITIES', 44, 152);
  docCtx.fillText('DATE — 04 DEC', 44, 170);
  docCtx.fillStyle = '#3d3526';
  docCtx.font = '400 13px "Inter Var", sans-serif';
  docCtx.letterSpacing = '0px';
  let y = wrapLine(
    'The treads on the east flight have worn past the marking. Until the refit lands, the west core is the way up — the lift lobby keeps its hours and the fire doors were checked in November.',
    44,
    202,
    w - 96,
    21
  );
  y = wrapLine(
    'Figures below are the week to Thursday. The closed flight costs us four minutes at peak; the refit is priced against that and nothing else.',
    44,
    y + 12,
    w - 96,
    21
  );
  const ty = y + 28;
  docCtx.font = '500 11px "Mona Sans Var", Inter, sans-serif';
  docCtx.letterSpacing = '1.5px';
  docCtx.fillStyle = faded;
  docCtx.fillText('ITEM', 44, ty);
  docCtx.fillText('STATUS', 300, ty);
  docCtx.fillText('NOTE', 470, ty);
  const rows = [
    ['East stairwell', 'Closed', 'Tread wear'],
    ['Lift B', 'Service', 'Annual'],
    ['Fire doors', 'OK', 'Checked Nov'],
  ];
  docCtx.fillStyle = '#3d3526';
  rows.forEach((row, index) => {
    const ry = ty + 26 + index * 26;
    docCtx.fillText(row[0], 44, ry);
    docCtx.fillText(row[1], 300, ry);
    docCtx.fillText(row[2], 470, ry);
    docCtx.strokeStyle = rule;
    docCtx.beginPath();
    docCtx.moveTo(44, ry + 9);
    docCtx.lineTo(w - 44, ry + 9);
    docCtx.stroke();
  });
  docCtx.save();
  docCtx.translate(w * 0.66, h * 0.66);
  docCtx.rotate(-0.16);
  docCtx.strokeStyle = 'rgba(184, 64, 46, 0.8)';
  docCtx.lineWidth = 2.5;
  docCtx.strokeRect(-118, -30, 236, 60);
  docCtx.strokeRect(-111, -23, 222, 46);
  docCtx.fillStyle = 'rgba(184, 64, 46, 0.85)';
  docCtx.font = '700 19px "Mona Sans Var", Inter, sans-serif';
  docCtx.letterSpacing = '4px';
  docCtx.textAlign = 'center';
  docCtx.fillText('DRAFT — DO NOT SEND', 0, 7);
  docCtx.textAlign = 'left';
  docCtx.letterSpacing = '0px';
  docCtx.restore();
  docCtx.fillStyle = ink;
  docCtx.font = '400 22px "Lora Var", Georgia, serif';
  docCtx.fillText('R. Mercer', w - 270, h - 66);
  docCtx.font = '500 10px "Mona Sans Var", Inter, sans-serif';
  docCtx.letterSpacing = '2px';
  docCtx.fillStyle = faded;
  docCtx.fillText('FACILITIES LEAD', w - 270, h - 46);
  docCtx.textAlign = 'center';
  docCtx.fillText('PAGE 1 OF 1 — WORKING DRAFT', w / 2, h - 30);
  docCtx.textAlign = 'left';
  docCtx.letterSpacing = '0px';
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rect.w = Math.min(W * PAPER_W, 900);
  rect.h = Math.min(H * PAPER_H, 620);
  rect.x = (W - rect.w) / 2;
  rect.y = SLOT_H + 26;
  makeStrips();
  renderDoc();
}

function draw(nowMs) {
  ctx.clearRect(0, 0, W, H);
  const t = t0 < 0 ? -1 : (nowMs - t0) / 1000;
  if (t < 0) {
    ctx.drawImage(doc, rect.x, rect.y, rect.w, rect.h);
    return;
  }
  for (const s of strips) {
    const p = Math.min(1, Math.max(0, (t - s.delay) / FEED_TIME));
    if (p >= 1) {
      if (!s.spawned) {
        s.spawned = true;
        for (let k = 0; k < CONFETTI_PER_STRIP; k++) {
          confetti.push({
            x: rect.x + s.i * s.w + Math.random() * s.w,
            y: SLOT_H + 8,
            vy: 130 + Math.random() * 140,
            born: t,
            phase: Math.random() * Math.PI * 2,
            amp: 10 + Math.random() * 22,
            rot: (Math.random() - 0.5) * 1.4,
            w: 3.5 + Math.random() * 3.5,
            h: 42 + Math.random() * 66,
            tone: Math.random() < 0.22 ? '#d96a3b' : '#efe7d3',
          });
        }
      }
      continue;
    }
    const e = p * p;
    const scx = rect.x + s.i * s.w + s.w / 2;
    ctx.save();
    ctx.translate(scx + Math.sin(p * 9 + s.i) * 1.6, SLOT_H);
    ctx.rotate(s.rot * p);
    ctx.drawImage(
      doc,
      s.i * s.w * dpr,
      0,
      s.w * dpr,
      rect.h * dpr,
      -s.w / 2,
      rect.y - SLOT_H - rect.h * e,
      s.w,
      rect.h
    );
    ctx.restore();
  }
  for (let k = confetti.length - 1; k >= 0; k--) {
    const c = confetti[k];
    const age = t - c.born;
    const cy = c.y + c.vy * age;
    if (cy > H + 60) {
      confetti.splice(k, 1);
      continue;
    }
    const alpha = cy > H * 0.72 ? Math.max(0, 1 - (cy - H * 0.72) / (H * 0.26)) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(c.x + Math.sin(age * 3.1 + c.phase) * c.amp, cy);
    ctx.rotate(c.rot + Math.sin(age * 2.2 + c.phase) * 0.5);
    ctx.fillStyle = c.tone;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

function shred() {
  if (t0 >= 0) return;
  t0 = performance.now();
  gsap.fromTo(
    finalView,
    { autoAlpha: 0, y: 34 },
    { autoAlpha: 1, y: 0, duration: 0.75, ease: 'power2.out', delay: 0.55 }
  );
}

function restore() {
  t0 = -1;
  strips.forEach((s) => {
    s.spawned = false;
  });
  confetti.length = 0;
  gsap.set(finalView, { autoAlpha: 0, y: 34 });
}

shredBtn.addEventListener('click', shred);
restoreBtn.addEventListener('click', restore);
window.addEventListener('resize', layout);
layout();
document.fonts.ready.then(renderDoc);
Promise.all([
  document.fonts.load('600 30px "Lora Var"'),
  document.fonts.load('400 13px "Inter Var"'),
  document.fonts.load('500 11px "Mona Sans Var"'),
]).then(renderDoc);

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
