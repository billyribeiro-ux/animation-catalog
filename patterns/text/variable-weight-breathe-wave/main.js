/**
 * Variable weight breathe wave: the headline is split into characters after the fonts are
 * ready, then a requestAnimationFrame loop writes each character's weight from a travelling
 * sine. Because the weight axis changes glyph widths, the line itself swells and relaxes
 * with the wave. Pure rAF, no library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WEIGHT = 210; // hairline end of the oscillation
const MAX_WEIGHT = 900; // black end of the oscillation
const SPEED = 1.35; // radians per second; 2*pi/SPEED is the wave period
const PHASE_STEP = 0.5; // radians between neighbouring characters
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.headline');
const weightReadout = document.querySelector('[data-weight]');
const charReadout = document.querySelector('[data-char]');
const clockReadout = document.querySelector('[data-clock]');

const split = (element) => {
  const words = element.textContent.trim().split(/\s+/);
  element.textContent = '';
  const chars = [];
  words.forEach((word, wordIndex) => {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'w';
    for (const glyph of word) {
      const char = document.createElement('span');
      char.className = 'c';
      char.textContent = glyph;
      wordSpan.appendChild(char);
      chars.push(char);
    }
    element.appendChild(wordSpan);
    if (wordIndex < words.length - 1) element.appendChild(document.createTextNode(' '));
  });
  return chars;
};

document.fonts.ready.then(() => {
  const chars = split(headline);
  const middle = Math.floor(chars.length / 2);
  charReadout.textContent = `${middle + 1}/${chars.length}`;

  let lastWeight = -1;
  const frame = (now) => {
    const t = now / 1000;
    chars.forEach((char, index) => {
      const wave = 0.5 + 0.5 * Math.sin(t * SPEED - index * PHASE_STEP);
      const weight = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * wave;
      char.style.fontVariationSettings = `'wght' ${weight.toFixed(1)}`;
      if (index === middle) lastWeight = weight;
    });
    weightReadout.textContent = `wght ${Math.round(lastWeight)}`;
    clockReadout.textContent = t.toFixed(1);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
