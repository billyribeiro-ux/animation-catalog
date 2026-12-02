/**
 * Hover text rotate X: every letter sits on a two-face 3D prism and rolls 90 degrees around the
 * horizontal X axis in a staggered wave on hover, while vertical pointer movement pitches the
 * characters locally around the same axis.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHAR_DURATION = 0.88; // seconds for a single letter prism to complete its 90-degree turn
const CHAR_STAGGER = 0.068; // seconds between consecutive letters in the wave
const FLIP_ANGLE = 90; // degrees of X-axis rotation between upright and italic serif faces
const PITCH_RANGE = 24; // degrees of extra X-axis pitch driven by pointer vertical position
const PROXIMITY_TILT = 18; // extra local X-axis lean on characters closest to pointer x
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const links = [...document.querySelectorAll('.rot-link')];

function buildPrisms(word) {
  const text = word.textContent.trim();
  word.textContent = '';
  word.setAttribute('aria-label', text);
  const items = [];
  for (const glyph of text) {
    const cell = document.createElement('span');
    cell.className = 'char-cell';
    cell.setAttribute('aria-hidden', 'true');

    const pitch = document.createElement('span');
    pitch.className = 'char-pitch';

    const cube = document.createElement('span');
    cube.className = 'char-cube';

    const ch = glyph === ' ' ? '\u00a0' : glyph;
    const front = document.createElement('span');
    front.className = 'face face-front';
    front.textContent = ch;

    const bottom = document.createElement('span');
    bottom.className = 'face face-bottom';
    bottom.textContent = ch;

    cube.append(front, bottom);
    pitch.append(cube);
    cell.append(pitch);
    word.append(cell);
    items.push({ pitch, cube });
  }
  return items;
}

links.forEach((link) => {
  const word = link.querySelector('[data-rot]');
  const rule = link.querySelector('.rule');
  const chars = buildPrisms(word);
  const cubes = chars.map((c) => c.cube);
  const pitches = chars.map((c) => c.pitch);

  const flipTl = gsap.timeline({ paused: true });
  flipTl
    .to(cubes, {
      rotationX: FLIP_ANGLE,
      duration: reduced ? 0.15 : CHAR_DURATION,
      stagger: reduced ? 0 : CHAR_STAGGER,
      ease: EASE,
    }, 0)
    .to(rule, {
      scaleX: 1,
      duration: 0.75,
      ease: 'power3.out',
    }, 0.08);

  function updatePitch(event) {
    if (reduced) return;
    const rect = link.getBoundingClientRect();
    const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
    const ny = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / Math.max(1, rect.height));
    const basePitch = (ny - 0.5) * PITCH_RANGE * 2;

    chars.forEach((item, index) => {
      const ratio = chars.length > 1 ? index / (chars.length - 1) : 0.5;
      const dist = Math.abs(ratio - nx);
      const local = Math.exp(-((dist / 0.22) ** 2)) * PROXIMITY_TILT * (ny >= 0.5 ? 1 : -1);
      gsap.to(item.pitch, {
        rotationX: basePitch + local,
        duration: 0.38,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
  }

  link.addEventListener('pointerenter', (event) => {
    flipTl.timeScale(1).play();
    updatePitch(event);
  });

  link.addEventListener('pointermove', updatePitch);

  link.addEventListener('pointerleave', () => {
    flipTl.timeScale(1.45).reverse();
    gsap.to(pitches, { rotationX: 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
  });
});
