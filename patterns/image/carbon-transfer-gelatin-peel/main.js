/**
 * Carbon transfer. A mirrored pigmented gelatin relief clings to its steel support above a
 * blank sheet of final paper; the scroll rolls the wet transfer curl down the sheet, laying
 * the image onto the paper in three pigment passes until the deep carbon print sits complete.
 * Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 440; // scroll track height, in viewport heights
const RIG = { cx: 0.475, sheetW: 0.3 }; // rig centre and sheet width, fractions of the viewport
const SUPPORT = { y: 0.315, h: 0.245 }; // relief image area on the support, fractions of the height
const PAPER = { y: 0.615, h: 0.315 }; // final paper box, fractions of the height
const CURL_H = 0.075; // height of the rolling transfer curl, fraction of the height
const PEEL_START = 0.1; // progress where the peel begins
const PEEL_END = 0.9; // progress where the transfer seats
const PASS_THRESHOLDS = [0.18, 0.52, 0.86]; // transfer fraction at which each pass reads done
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const passRows = [...document.querySelectorAll('[data-pass]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 2;
let H = 2;
let DPR = 1;
let progress = 0;
let chip = '';
let dirty = true;
let raf = 0;
let art = null; // the toned print, correct-reading, at paper size
let relief = null; // the same image mirrored, at support size
let photoReady = false;

const photo = new Image();
photo.onload = () => {
  photoReady = true;
  buildArt();
  buildRelief();
  requestDraw();
};
photo.src = '/assets/abstract-05.jpg';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return c;
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// The print, toned toward carbon pigments: warm sepia shadows, cream relief highlights.
function buildArt() {
  const w = Math.max(2, Math.round(RIG.sheetW * W));
  const h = Math.max(2, Math.round(PAPER.h * H));
  art = makeCanvas(w, h);
  const c = art.getContext('2d');
  if (photoReady) {
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    const s = Math.max(w / photo.width, h / photo.height);
    const sw = w / s;
    const sh = h / s;
    const sx = (photo.width - sw) / 2;
    const sy = (photo.height - sh) / 2;
    c.filter = 'saturate(0.55) sepia(0.28) contrast(1.07)';
    c.drawImage(photo, sx, sy, sw, sh, 0, 0, w, h);
    c.filter = 'none';
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = 'rgba(122,86,52,0.20)';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'screen';
    c.fillStyle = 'rgba(244,220,174,0.08)';
    c.fillRect(0, 0, w, h);
    c.restore();
  } else {
    c.fillStyle = '#6a4c2e';
    c.fillRect(0, 0, w, h);
  }
}

// The relief on its temporary support reads mirrored.
function buildRelief() {
  const w = Math.max(2, Math.round(RIG.sheetW * W));
  const sh = Math.max(2, Math.round(SUPPORT.h * H));
  relief = makeCanvas(w, sh);
  const c = relief.getContext('2d');
  if (!art) return;
  const ah = art.height;
  const cropH = Math.min(ah, sh * (ah / Math.max(1, PAPER.h * H)) || ah);
  c.save();
  c.translate(w, 0);
  c.scale(-1, 1);
  const sy = Math.max(0, (ah - cropH) / 2);
  c.drawImage(art, 0, sy, art.width, cropH, 0, 0, w, sh);
  c.restore();
}

function draw(p) {
  const t = clamp01((p - PEEL_START) / (PEEL_END - PEEL_START));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // studio wall
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#262b33');
  g.addColorStop(0.6, '#20242b');
  g.addColorStop(1, '#191c22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const wash = ctx.createRadialGradient(RIG.cx * W, H * 0.45, 0, RIG.cx * W, H * 0.45, W * 0.42);
  wash.addColorStop(0, 'rgba(120,130,145,0.18)');
  wash.addColorStop(1, 'rgba(120,130,145,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);
  // rinse tray
  g = ctx.createLinearGradient(0, H * 0.86, 0, H);
  g.addColorStop(0, '#3d434d');
  g.addColorStop(1, '#2c3138');
  ctx.fillStyle = g;
  ctx.fillRect(0, H * 0.86, W, H * 0.14);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, H * 0.86, W, 1.5);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = 'rgba(180,200,215,0.05)';
    ctx.fillRect(W * (0.06 + i * 0.05), H * (0.9 + 0.02 * i), W * 0.3, 1);
  }

  const sw = RIG.sheetW * W;
  const cx = RIG.cx * W;
  const supY = SUPPORT.y * H;
  const supH = SUPPORT.h * H;
  const papY = PAPER.y * H;
  const papH = PAPER.h * H;
  const curlY = papY + t * papH;

  // steel support board
  rr(ctx, cx - sw / 2 - W * 0.01, supY - H * 0.055, sw + W * 0.02, supH + H * 0.075, 10);
  ctx.fillStyle = '#363b43';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#585f69';
  ctx.fillRect(cx - sw * 0.18, supY - H * 0.062, sw * 0.36, H * 0.012);
  ctx.fillRect(cx - sw * 0.18, supY + supH + H * 0.052, sw * 0.36, H * 0.012);

  // relief sheet: image above the peel line, bare wet gelatin below it
  const visH = supH * (1 - t);
  if (relief && visH > 2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - sw / 2, supY, sw, visH);
    ctx.clip();
    ctx.drawImage(relief, cx - sw / 2, supY, sw, supH);
    ctx.restore();
    // wet sheen over the relief
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - sw / 2, supY, sw, visH);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.save();
    ctx.translate(cx - sw * 0.28, supY + visH * 0.5);
    ctx.rotate(-0.55);
    ctx.fillRect(-7, -supH, 12, supH * 3);
    ctx.restore();
    ctx.restore();
  }
  if (t > 0.001) {
    const frY = supY + visH;
    const frH = supH - visH;
    if (frH > 1) {
      const wg = ctx.createLinearGradient(cx - sw / 2, frY, cx + sw / 2, frY + frH);
      wg.addColorStop(0, 'rgba(214,208,196,0.85)');
      wg.addColorStop(1, 'rgba(186,180,168,0.9)');
      ctx.fillStyle = wg;
      ctx.fillRect(cx - sw / 2, frY, sw, frH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - sw / 2, frY, sw, frH);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.save();
      ctx.translate(cx - sw * 0.2, frY + frH * 0.4);
      ctx.rotate(-0.5);
      ctx.fillRect(-6, -frH, 10, frH * 2.4);
      ctx.restore();
      ctx.save();
      ctx.translate(cx + sw * 0.22, frY + frH * 0.3);
      ctx.rotate(-0.5);
      ctx.fillRect(-4, -frH, 7, frH * 2.4);
      ctx.restore();
      ctx.restore();
    }
  }

  // peel shadow between support and paper
  const gapG = ctx.createLinearGradient(0, supY + supH, 0, papY);
  gapG.addColorStop(0, 'rgba(0,0,0,0.30)');
  gapG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gapG;
  ctx.fillRect(cx - sw * 0.6, supY + supH, sw * 1.2, Math.max(0, papY - supY - supH));

  // final paper
  rr(ctx, cx - sw / 2, papY, sw, papH, 6);
  ctx.fillStyle = '#efe8d8';
  ctx.fill();
  ctx.save();
  rr(ctx, cx - sw / 2, papY, sw, papH, 6);
  ctx.clip();
  const printH = papH * t;
  if (art && printH > 2) ctx.drawImage(art, 0, 0, art.width, printH, cx - sw / 2, papY, sw, printH);
  const wetY = papY + printH;
  const wetH = papH - printH;
  if (wetH > 1) {
    ctx.fillStyle = 'rgba(148,138,116,0.30)';
    ctx.fillRect(cx - sw / 2, wetY, sw, wetH);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.save();
    ctx.translate(cx - sw * 0.1, wetY + wetH * 0.4);
    ctx.rotate(-0.5);
    ctx.fillRect(-5, -wetH, 9, wetH * 2.5);
    ctx.restore();
  }
  ctx.restore();
  rr(ctx, cx - sw / 2 + 0.5, papY + 0.5, sw - 1, papH - 1, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // the rolling transfer curl
  if (t > 0.001 && t < 0.999) {
    const ch = CURL_H * H;
    const cg = ctx.createLinearGradient(0, curlY - ch / 2, 0, curlY + ch / 2);
    cg.addColorStop(0, '#f8eed9');
    cg.addColorStop(0.45, '#dcc094');
    cg.addColorStop(1, '#8a6134');
    rr(ctx, cx - sw / 2, curlY - ch / 2, sw, ch, ch / 2);
    ctx.fillStyle = cg;
    ctx.fill();
    if (art) {
      ctx.save();
      rr(ctx, cx - sw / 2 + 4, curlY - ch / 2, sw - 8, ch, Math.max(1, ch / 2 - 2));
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(art, 0, art.height * 0.2, art.width, 6, cx - sw / 2 + 4, curlY - ch * 0.12, sw - 8, 5);
      ctx.drawImage(art, 0, art.height * 0.55, art.width, 6, cx - sw / 2 + 4, curlY + ch * 0.16, sw - 8, 5);
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    rr(ctx, cx - sw / 2 + 8, curlY - ch / 2 + ch * 0.16, sw - 16, ch * 0.14, ch * 0.07);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    const us = ctx.createLinearGradient(0, curlY + ch / 2, 0, curlY + ch / 2 + 14);
    us.addColorStop(0, 'rgba(0,0,0,0.28)');
    us.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = us;
    ctx.fillRect(cx - sw / 2, curlY + ch / 2, sw, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(cx - sw * 0.3, curlY + ch / 2, 2, H * 0.03);
    ctx.fillRect(cx + sw * 0.18, curlY + ch / 2, 2, H * 0.02);
  }

  // mono captions on the board margins, clear of the copy column
  ctx.font = `500 ${Math.max(9, Math.round(H * 0.014))}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = 'rgba(200,206,214,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('GELATIN RELIEF · MIRRORED', cx, supY - 12);
  ctx.fillText('FINAL PAPER', cx, papY - 12);
  ctx.textAlign = 'left';

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function requestDraw() {
  dirty = true;
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame() {
  raf = 0;
  if (!dirty) return;
  dirty = false;
  draw(progress);
}

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildArt();
  buildRelief();
  requestDraw();
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = clamp01(self.progress);
    const t = clamp01((progress - PEEL_START) / (PEEL_END - PEEL_START));
    const next = t <= 0.02
      ? 'Relief soaked · ready to peel'
      : t < 0.98
        ? `Transfer ${String(Math.round(t * 100)).padStart(3, '0')} % · curl rolling`
        : 'Deep carbon print · passes seated';
    if (next !== chip) {
      chip = next;
      stageEl.textContent = chip;
    }
    passRows.forEach((li, i) => {
      const done = t >= PASS_THRESHOLDS[i];
      if (done !== li.classList.contains('done')) {
        li.classList.toggle('done', done);
        li.querySelector('.mk').textContent = done ? '✓' : '·';
      }
    });
    readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
    fillEl.style.transform = `scaleX(${progress})`;
    requestDraw();
  },
});

layout();
draw(progress);
window.addEventListener('resize', layout);
document.fonts.ready.then(requestDraw);
