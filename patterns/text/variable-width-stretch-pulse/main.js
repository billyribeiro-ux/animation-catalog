/**
 * Variable width stretch pulse: the headline is split into characters after the fonts are
 * ready, then a rAF loop writes each character's Mona Sans width axis from a shared beat —
 * a sine pulsing between condensed (75) and extended (125) with a small phase offset per
 * character, so a stretch travels rhythmically down the headline and back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WIDTH = 75; // condensed end of the pulse
const MAX_WIDTH = 125; // extended end of the pulse
const BPM = 42; // beats per minute; one full condensed-extended-condensed cycle per beat
const PHASE_STEP = 0.42; // radians of delay per character along the headline
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.headline');
const widthReadout = document.querySelector('[data-width]');
const beatReadout = document.querySelector('[data-beat]');

const split = (element) => {
  const chars = [];
  element.querySelectorAll('.line').forEach((line) => {
    const words = line.textContent.trim().split(/\s+/);
    line.textContent = '';
    words.forEach((word) => {
      const wordSpan = document.createElement('span');
      wordSpan.className = 'w';
      for (const glyph of word) {
        const char = document.createElement('span');
        char.className = 'c';
        char.textContent = glyph;
        wordSpan.appendChild(char);
        chars.push(char);
      }
      line.appendChild(wordSpan);
      line.appendChild(document.createTextNode(' '));
    });
  });
  return chars;
};

document.fonts.ready.then(() => {
  const chars = split(headline);
  const middle = Math.floor(chars.length / 2);
  const omega = (BPM * Math.PI * 2) / 60; // radians per second

  let lastWidth = -1;
  const frame = (now) => {
    const t = now / 1000;
    chars.forEach((char, index) => {
      const wave = 0.5 + 0.5 * Math.sin(t * omega - index * PHASE_STEP);
      const width = MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * wave;
      char.style.fontVariationSettings = `'wdth' ${width.toFixed(1)}`;
      if (index === middle) lastWidth = width;
    });
    widthReadout.textContent = `wdth ${Math.round(lastWidth)}`;
    beatReadout.textContent = String(Math.floor((t * BPM) / 60) % 100).padStart(2, '0');
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
