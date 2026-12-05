/**
 * Fader throw crossfade. A mixer fader sits over two full-page decks: its position is the
 * crossfade between them. The value is chased with a lerp so the throw feels weighted, and
 * four VU columns bounce with each deck's share of the mix.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADER_H = 300; // px travel of the fader
const THUMB_H = 26; // px height of the fader thumb
const CHASE = 0.1; // how fast the mix chases the fader value
const SEGMENTS = 13; // VU segments per column
// ---------------------------------------------------------------------------------------------

const deckA = document.querySelector('[data-deck-a]');
const deckB = document.querySelector('[data-deck-b]');
const fader = document.querySelector('[data-fader]');
const thumb = document.querySelector('[data-thumb]');
const readEl = document.querySelector('[data-read]');
const vu = document.querySelector('[data-vu]');
const ctx = vu.getContext('2d');
const VU_W = vu.width;
const VU_H = vu.height;

// Fader notches.
for (let i = 0; i <= 10; i++) {
  const notch = document.createElement('span');
  notch.className = 'notch';
  notch.style.top = `${8 + (i / 10) * (FADER_H - 16)}px`;
  fader.insertBefore(notch, thumb);
}

const mix = { target: 0, disp: 0 };
let active = false;

const setFromEvent = (e) => {
  const r = fader.getBoundingClientRect();
  mix.target = gsap.utils.clamp(0, 1, 1 - (e.clientY - r.top) / r.height);
};
fader.addEventListener('pointerdown', (e) => {
  active = true;
  fader.setPointerCapture(e.pointerId);
  setFromEvent(e);
});
fader.addEventListener('pointermove', (e) => {
  if (active) setFromEvent(e);
});
const release = () => {
  active = false;
};
fader.addEventListener('pointerup', release);
fader.addEventListener('pointercancel', release);

const COLUMNS = [
  { f1: 5.1, f2: 3.3, p1: 0.0, p2: 2.1 }, // A left
  { f1: 4.3, f2: 3.9, p1: 1.4, p2: 0.6 }, // A right
  { f1: 5.7, f2: 2.9, p1: 3.2, p2: 1.1 }, // B left
  { f1: 4.9, f2: 4.4, p1: 2.2, p2: 4.0 }, // B right
];
const peaks = [0, 0, 0, 0];

function drawVU(time, e) {
  const colW = VU_W / 4;
  const segH = (VU_H - 6) / SEGMENTS;
  ctx.clearRect(0, 0, VU_W, VU_H);
  COLUMNS.forEach((c, col) => {
    const gain = col < 2 ? 1 - e : e;
    const level = gain * (0.6 + 0.32 * Math.sin(time * c.f1 + c.p1) * Math.sin(time * c.f2 + c.p2) + 0.08);
    const lit = level * SEGMENTS;
    peaks[col] = Math.max(peaks[col] - 0.01, lit);
    for (let s = 0; s < SEGMENTS; s++) {
      const fromBottom = s;
      const y = VU_H - 3 - (fromBottom + 1) * segH;
      const share = s / SEGMENTS;
      const on = s < lit;
      ctx.fillStyle = on
        ? share > 0.86
          ? '#e4471f'
          : share > 0.68
            ? '#e8a33d'
            : '#9fc06a'
        : 'rgba(244, 241, 234, 0.09)';
      ctx.beginPath();
      ctx.roundRect(col * colW + 5, y, colW - 10, segH - 3, 2);
      ctx.fill();
    }
    const py = VU_H - 3 - (peaks[col] + 0.4) * segH;
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(col * colW + 5, py, colW - 10, 2);
  });
}

const pct = (v) => String(Math.round(v * 100)).padStart(3, '0');
let lastE = -1;

function frame(now) {
  const t = now / 1000;
  mix.disp += (mix.target - mix.disp) * CHASE;
  const e = mix.disp * mix.disp * (3 - 2 * mix.disp);
  if (Math.abs(e - lastE) > 0.0004) {
    lastE = e;
    deckB.style.opacity = e.toFixed(3);
    deckB.style.transform = `scale(${(1.045 - 0.045 * e).toFixed(4)})`;
    thumb.style.transform = `translateY(${((1 - mix.disp) * (FADER_H - THUMB_H)).toFixed(1)}px)`;
    readEl.textContent = `A ${pct(1 - e)} \u00B7 B ${pct(e)}`;
  }
  drawVU(t, e);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
