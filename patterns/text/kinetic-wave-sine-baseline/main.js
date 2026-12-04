/**
 * Wave sine baseline. The display word is split into glyphs; each frame every glyph reads
 * its cached x-centre, takes the height of a travelling sine wave at that point and tilts
 * by the local slope. The same function is sampled into an SVG path so the baseline the
 * letters are riding is drawn live underneath them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'UNDULATION';
const AMP_EM = 0.16; // wave amplitude in em of the display size
const WL_EM = 2.6; // wavelength in em of the display size
const PERIOD = 5.5; // seconds for the wave to travel one wavelength
const TILT = 0.8; // how much of the local slope each glyph takes on
const PATH_POINTS = 72; // samples along the drawn baseline
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const block = document.querySelector('[data-block]');
const word = document.querySelector('[data-word]');
const svg = document.querySelector('[data-svg]');
const pathEl = document.querySelector('[data-path]');

word.textContent = ''; // drop the source text; the glyph spans replace it
const chars = [...WORD].map((glyph) => {
  const el = document.createElement('span');
  el.className = 'ch';
  el.textContent = glyph;
  word.appendChild(el);
  return el;
});

let amp = 0;
let k = 1; // radians per pixel along the wave
let omega = TAU / PERIOD; // radians per second of travel
let centres = [];

function layout() {
  // Fit: measured at a fixed 100px the word's width scales linearly, so one ratio sizes it
  // to span the block edge to edge at any viewport, whatever the font metrics do.
  word.style.fontSize = '100px';
  const natural = word.scrollWidth || 1;
  word.style.fontSize = `${((block.clientWidth * 0.985) / natural) * 100}px`;
  const fontSize = parseFloat(getComputedStyle(word).fontSize);
  amp = fontSize * AMP_EM;
  k = TAU / (fontSize * WL_EM);
  const blockBox = block.getBoundingClientRect();
  const wordBox = word.getBoundingClientRect();
  centres = chars.map((ch) => wordBox.left - blockBox.left + ch.offsetLeft + ch.offsetWidth / 2);
  // Sit the baseline path so its midline passes through the text baseline (about 0.8em down).
  const baseline = wordBox.top - blockBox.top + fontSize * 0.8;
  svg.style.top = `${Math.round(baseline - svg.clientHeight / 2)}px`;
}

function frame(now) {
  const t = now / 1000;
  const width = block.clientWidth;
  const mid = svg.clientHeight / 2;
  let d = '';
  for (let index = 0; index <= PATH_POINTS; index++) {
    const x = (index / PATH_POINTS) * width;
    const y = mid + amp * Math.sin(x * k - omega * t);
    d += (index ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  pathEl.setAttribute('d', d);
  chars.forEach((ch, index) => {
    const phase = centres[index] * k - omega * t;
    const y = amp * Math.sin(phase);
    const deg = Math.atan(amp * k * Math.cos(phase)) * (180 / Math.PI) * TILT;
    ch.style.transform = `translateY(${y.toFixed(1)}px) rotate(${deg.toFixed(2)}deg)`;
  });
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
layout();
requestAnimationFrame(frame);
