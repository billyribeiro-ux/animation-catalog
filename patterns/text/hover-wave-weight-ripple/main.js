/**
 * Hover weight ripple: the headline is split into characters after the fonts are ready.
 * Pointerenter on a character starts a weight surge there (260 to 900) that travels outward,
 * each neighbour delayed by its distance from the origin, then every character relaxes back.
 * Sweeping the pointer across the line leaves a wake of overlapping ripples.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WEIGHT = 260; // resting weight of every character
const PEAK_WEIGHT = 900; // weight at the ripple's origin
const RIPPLE_STEP = 0.05; // seconds of delay per character of distance from the origin
const RIPPLE_FALLOFF = 0.78; // each step of distance keeps this share of the surge, so the wave stays local
const ATTACK = 0.34; // seconds to surge from base to peak
const RELEASE = 1.05; // seconds to relax back to base
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.headline');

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
      char.style.setProperty('--w', String(BASE_WEIGHT));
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

  const ripple = (origin) => {
    chars.forEach((char, index) => {
      if (char._ripple) char._ripple.kill();
      const distance = Math.abs(index - origin);
      const peak = BASE_WEIGHT + (PEAK_WEIGHT - BASE_WEIGHT) * Math.pow(RIPPLE_FALLOFF, distance);
      const timeline = gsap.timeline({ delay: distance * RIPPLE_STEP });
      timeline
        .to(char, { '--w': peak, duration: ATTACK, ease: 'power2.out' })
        .to(char, { '--w': BASE_WEIGHT, duration: RELEASE, ease: 'power2.inOut' });
      char._ripple = timeline;
    });
  };

  chars.forEach((char, index) => {
    char.addEventListener('pointerenter', () => ripple(index));
  });
});
