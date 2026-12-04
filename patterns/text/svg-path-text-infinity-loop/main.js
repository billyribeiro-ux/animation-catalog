/**
 * Typography streaming around a figure-eight track. The phrase is measured once, repeated
 * until it overfills the lemniscate, then startOffset is advanced and wrapped by exactly
 * one repetition's length, so the stream has no seam. Letters ride the path's own
 * orientation, which is what makes the two loops read as one continuous ribbon.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 85; // px per second along the track
const PHRASE = 'around we go — ';
const ACCENT_EVERY = 3; // every nth repetition picks up the accent colour
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const track = document.getElementById('eight');
const tp = document.querySelector('[data-tp]');
const probe = document.querySelector('[data-measure]');

function frame(now) {
  const t = now / 1000;
  tp.setAttribute('startOffset', (-(t * SPEED) % unit).toFixed(1));
  requestAnimationFrame(frame);
}

let unit = 1;

document.fonts.ready.then(() => {
  unit = probe.getComputedTextLength();
  const reps = Math.ceil(track.getTotalLength() / unit) + 2;
  for (let index = 0; index < reps; index++) {
    const tspan = document.createElementNS(SVG_NS, 'tspan');
    tspan.textContent = PHRASE;
    if (index % ACCENT_EVERY === ACCENT_EVERY - 1) tspan.setAttribute('class', 'mark');
    tp.appendChild(tspan);
  }
  requestAnimationFrame(frame);
});
