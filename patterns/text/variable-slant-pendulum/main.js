/**
 * Variable slant pendulum: each character of the serif headline swings on a skewX transform
 * between upright and a deep synthesised italic, with a small phase offset per character so
 * the slant sweeps through the line like a slow pendulum. The vendored fonts carry no slant
 * axis (font-style: italic would snap to one synthesised angle for the whole run), so a
 * per-character skewX transform stands in for the axis.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SLANT = 22; // degrees at the deepest end of the swing (italic direction)
const SPEED = 1.45; // radians per second; 2*pi/SPEED is one full up-and-back swing
const PHASE_STEP = 0.28; // radians of delay per character along the headline
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.headline');
const slantReadout = document.querySelector('[data-slant]');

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

  let lastSlant = 0;
  const frame = (now) => {
    const t = now / 1000;
    chars.forEach((char, index) => {
      const wave = 0.5 + 0.5 * Math.sin(t * SPEED - index * PHASE_STEP);
      const slant = -MAX_SLANT * wave;
      char.style.transform = `skewX(${slant.toFixed(2)}deg)`;
      if (index === middle) lastSlant = slant;
    });
    slantReadout.textContent = `skew ${lastSlant.toFixed(1)}°`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
