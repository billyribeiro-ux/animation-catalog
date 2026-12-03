/**
 * Masked stripe barber fill: translates an angled SVG pattern fill continuously through a
 * bold display wordmark while modulating the relative widths of the ink, vermilion and
 * cobalt contrast bands so the barber-pole texture shifts rhythmically.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PATTERN_SIZE = 120; // SVG pattern period width in user units
const STRIPE_ANGLE = -36; // diagonal angle of the barber stripes in degrees
const TRAVEL_SPEED = 78; // pattern units scrolled diagonally per second
const CONTRAST_FREQ = 1.4; // radians per second for shifting band contrast widths
const ANGLE_SWAY = 5; // subtle angle oscillation in degrees
// ---------------------------------------------------------------------------------------------

const pattern = document.querySelector('[data-pattern]');
const bandInk = document.querySelector('[data-band="ink"]');
const bandRed = document.querySelector('[data-band="red"]');
const bandCream = document.querySelector('[data-band="cream"]');
const bandBlue = document.querySelector('[data-band="blue"]');
const phaseEl = document.querySelector('[data-phase]');

const startTime = performance.now();

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  const shift = (elapsed * TRAVEL_SPEED) % PATTERN_SIZE;
  const angle = STRIPE_ANGLE + Math.sin(elapsed * 0.9) * ANGLE_SWAY;

  // Modulate the four diagonal stripe bands so contrast balance breathes continuously.
  const waveA = Math.sin(elapsed * CONTRAST_FREQ);
  const waveB = Math.cos(elapsed * CONTRAST_FREQ * 0.85);

  const wInk = 30 + waveA * 12;
  const wRed = 24 - waveA * 7 + waveB * 5;
  const wCream = 22 - waveB * 6;
  const wBlue = Math.max(12, PATTERN_SIZE - (wInk + wRed + wCream) - 10);

  bandInk.setAttribute('x', '0');
  bandInk.setAttribute('width', wInk.toFixed(1));

  bandRed.setAttribute('x', wInk.toFixed(1));
  bandRed.setAttribute('width', wRed.toFixed(1));

  bandCream.setAttribute('x', (wInk + wRed).toFixed(1));
  bandCream.setAttribute('width', wCream.toFixed(1));

  bandBlue.setAttribute('x', (wInk + wRed + wCream).toFixed(1));
  bandBlue.setAttribute('width', wBlue.toFixed(1));

  pattern.setAttribute('patternTransform', `rotate(${angle.toFixed(2)}) translate(${shift.toFixed(2)} 0)`);

  const deg = Math.round(((shift / PATTERN_SIZE) * 360) % 360);
  phaseEl.textContent = `ANGLE ${angle.toFixed(0)}° · PHASE ${String(deg).padStart(3, '0')}°`;
}

document.fonts.ready.then(() => {
  update();
  gsap.ticker.add(update);
});
