/**
 * Slice wave shift.
 *
 * The photograph is cut into 40 horizontal ribbons. Each frame redraws an uncut copy of the
 * image first, then draws every ribbon again with a horizontal offset taken from a sine that
 * travels down the stack — one phase step per ribbon — plus a slower second wave so the
 * motion never repeats exactly. The base copy fills whatever the wave opens up, and hairline
 * seams mark the cut.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-08.jpg';
const RIBBONS = 40; // number of horizontal ribbons
const AMP = 46; // px a crest travels
const SPEED = 1.05; // rad/s of the travelling wave
const PHASE_STEP = 0.34; // wave lag from one ribbon to the next
const SECOND_AMP = 7; // px of the slower second wave
const SEAM_ALPHA = 0.4; // darkness of the hairline seams between ribbons
const MAX_WIDTH = 1100;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseText = document.querySelector('[data-phase]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let base = null;

function layout() {
  const rect = hero.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  base = document.createElement('canvas');
  base.width = width;
  base.height = height;
  const bctx = base.getContext('2d');
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  bctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function frame(now) {
  const t = now / 1000;
  if (base) {
    ctx.drawImage(base, 0, 0);
    const bh = height / RIBBONS;
    const sh = base.height / RIBBONS;
    for (let i = 0; i < RIBBONS; i++) {
      const dx = AMP * Math.sin(t * SPEED - i * PHASE_STEP) + SECOND_AMP * Math.sin(t * 0.41 + i * 0.19);
      ctx.drawImage(base, 0, i * sh, base.width, sh, dx, i * bh, width, bh);
    }
    ctx.strokeStyle = `rgba(4, 10, 18, ${SEAM_ALPHA})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < RIBBONS; i++) {
      const y = Math.round(i * bh) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }
  if (phaseText) phaseText.textContent = `${(((t * SPEED) % (Math.PI * 2))).toFixed(2)} rad`;
  requestAnimationFrame(frame);
}

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
