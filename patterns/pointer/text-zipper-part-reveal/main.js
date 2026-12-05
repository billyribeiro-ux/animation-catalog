/**
 * Zipper part reveal. The headline is split into per-letter top and bottom halves that
 * overlap seamlessly when closed. A seam with a pull tab follows the pointer's x: to the
 * right of the seam the halves part — farther right, farther open — exposing the picture
 * behind the type. To the left the seam zips itself back shut.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TEXT = 'PULL APART';
const OPEN_SHARE = 0.42; // part distance at full open, as a share of the line height
const FALLOFF_LINES = 2.1; // falloff distance of the opening, in line heights
const SEAM_EASE = 11; // how fast the seam catches the pointer
const TOP_TILT = 3.5; // degrees the upper halves tip at full open
const BOT_TILT = 2.6; // degrees the lower halves tip at full open
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const seamEl = document.querySelector('[data-seam]');
const h1 = document.querySelector('[data-zip]');

h1.textContent = '';
const slots = [];
for (const ch of TEXT) {
  const slot = document.createElement('span');
  slot.className = 'slot';
  const sz = document.createElement('span');
  sz.className = 'sz';
  sz.textContent = ch === ' ' ? ' ' : ch;
  const top = document.createElement('span');
  top.className = 'half top';
  top.textContent = ch === ' ' ? '' : ch;
  const bot = document.createElement('span');
  bot.className = 'half bot';
  bot.textContent = ch === ' ' ? '' : ch;
  slot.append(sz, top, bot);
  h1.appendChild(slot);
  slots.push({ top, bot, cx: 0 });
}

let stageRect = null;
let OPEN = 40;
let FALLOFF = 200;

function measure() {
  stageRect = stage.getBoundingClientRect();
  let lineH = 0;
  for (const slot of slots) {
    const r = slot.top.parentElement.getBoundingClientRect();
    slot.cx = r.left + r.width / 2;
    lineH = r.height;
  }
  OPEN = lineH * OPEN_SHARE;
  FALLOFF = lineH * FALLOFF_LINES;
}
document.fonts.ready.then(measure);

const seam = { x: window.innerWidth / 2, target: window.innerWidth / 2 };
window.addEventListener('pointermove', (event) => {
  seam.target = event.clientX;
});

let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  if (stageRect) {
    const lo = stageRect.left - 30;
    const hi = stageRect.right + 30;
    const target = Math.max(lo, Math.min(hi, seam.target));
    seam.x += (target - seam.x) * (1 - Math.exp(-SEAM_EASE * dt));
    for (const slot of slots) {
      const dx = slot.cx - seam.x;
      let t = dx / FALLOFF;
      t = Math.max(0, Math.min(1, t));
      const s = t * t * (3 - 2 * t);
      const open = OPEN * s;
      slot.top.style.transform = `translate3d(0, ${(-open).toFixed(1)}px, 0) rotate(${(-s * TOP_TILT).toFixed(2)}deg)`;
      slot.bot.style.transform = `translate3d(0, ${(open * 0.82).toFixed(1)}px, 0) rotate(${(s * BOT_TILT).toFixed(2)}deg)`;
    }
    seamEl.style.transform = `translate3d(${(seam.x - stageRect.left).toFixed(1)}px, 0, 0)`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', measure);
