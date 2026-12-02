/**
 * Variable weight wave: splits display lines into character spans and sweeps Mona Sans
 * wght (200–900) and wdth (75–125) axes continuously from left to right along a sine wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WEIGHT = 200; // lightest weight at wave trough
const MAX_WEIGHT = 900; // heaviest weight at wave crest
const MIN_WIDTH = 75; // narrowest width axis percentage
const MAX_WIDTH = 125; // widest width axis percentage
const WAVE_SPEED = 2.6; // radians per second traveling left to right
const CHAR_STEP = 0.44; // phase step in radians between adjacent characters
const LINE_PHASE_OFFSET = 1.65; // phase shift in radians between stacked lines
const LIFT_PX = 10; // vertical baseline lift at the wave crest
// ---------------------------------------------------------------------------------------------

const lineEls = [...document.querySelectorAll('[data-wave-line]')];
const peakCharEl = document.querySelector('[data-peak-char]');
const peakAxesEl = document.querySelector('[data-peak-axes]');
const phaseEl = document.querySelector('[data-phase]');
const clockEl = document.querySelector('[data-clock]');

const chars = [];

lineEls.forEach((lineEl, lineIndex) => {
  const raw = lineEl.textContent;
  lineEl.textContent = '';
  [...raw].forEach((glyph, charIndex) => {
    const span = document.createElement('span');
    span.className = glyph === ' ' ? 'wave-char space' : 'wave-char';
    span.textContent = glyph === ' ' ? '\u00A0' : glyph;
    lineEl.appendChild(span);
    if (glyph !== ' ') {
      chars.push({ el: span, glyph, lineIndex, charIndex });
    }
  });
});

const baseColor = [242, 237, 228];
const crestColor = [240, 123, 72];

function mixColor(t) {
  const r = Math.round(baseColor[0] + (crestColor[0] - baseColor[0]) * t);
  const g = Math.round(baseColor[1] + (crestColor[1] - baseColor[1]) * t);
  const b = Math.round(baseColor[2] + (crestColor[2] - baseColor[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  const t = reduced ? 0.6 : (nowMs - startTime) / 1000;
  let peakVal = -1;
  let peakItem = chars[0];
  let peakWght = MAX_WEIGHT;
  let peakWdth = MAX_WIDTH;

  for (let i = 0; i < chars.length; i++) {
    const item = chars[i];
    const angle = t * WAVE_SPEED - item.charIndex * CHAR_STEP - item.lineIndex * LINE_PHASE_OFFSET;
    const wave = 0.5 + 0.5 * Math.sin(angle);
    const shaped = wave * wave * (3 - 2 * wave);

    const wght = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * shaped);
    const wdth = (MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * shaped).toFixed(1);
    const lift = (-LIFT_PX * shaped).toFixed(2);

    item.el.style.fontVariationSettings = `'wght' ${wght}, 'wdth' ${wdth}`;
    item.el.style.transform = `translate3d(0, ${lift}px, 0)`;
    item.el.style.color = mixColor(Math.pow(shaped, 2.2));

    if (item.lineIndex === 0 && shaped > peakVal) {
      peakVal = shaped;
      peakItem = item;
      peakWght = wght;
      peakWdth = Math.round(Number(wdth));
    }
  }

  const deg = Math.round(((t * WAVE_SPEED * 180) / Math.PI) % 360);
  peakCharEl.textContent = peakItem.glyph;
  peakAxesEl.textContent = `WGHT ${peakWght} · WDTH ${peakWdth}`;
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
  clockEl.textContent = `${t.toFixed(2).padStart(5, '0')}s`;

  if (!reduced) requestAnimationFrame(render);
}

document.fonts.ready.then(() => {
  render(performance.now());
});
