/**
 * Hover split text lift: bold display rows split once into characters with SplitText. Hovering a
 * row sweeps a dark ink inversion curtain across the band while characters rise in a staggered
 * wave centered on the pointer's horizontal position.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_LIFT = 5; // px baseline elevation of every character while a row is hovered
const WAVE_PEAK = 15; // extra px lift at the crest of the pointer-centered wave
const WAVE_SPREAD = 175; // px width of the horizontal wave crest across characters
const STAGGER = 0.028; // seconds between successive characters on hover entry
const DURATION = 0.52; // seconds for the staggered lift and inversion curtain
const CURTAIN_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const activeLabel = document.querySelector('[data-active]');

document.fonts.ready.then(() => {
  const rowStates = rows.map((row) => {
    const title = row.querySelector('[data-title]');
    const bg = row.querySelector('.row-bg');
    const arrow = row.querySelector('.arrow');
    const split = SplitText.create(title, { type: 'chars', charsClass: 'char-cell' });
    return { row, bg, arrow, chars: split.chars, enterTween: null, bgTween: null, active: false };
  });

  function waveY(char, index, count, pointerX) {
    const rect = char.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const norm = (cx - pointerX) / WAVE_SPREAD;
    const arch = Math.sin(((index + 0.5) / Math.max(1, count)) * Math.PI) * 7;
    return -(BASE_LIFT + arch + WAVE_PEAK * Math.exp(-(norm ** 2)));
  }

  function waveSkew(char, pointerX) {
    const rect = char.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const norm = Math.max(-1, Math.min(1, (cx - pointerX) / WAVE_SPREAD));
    return norm * -5;
  }

  function activate(state, pointerX) {
    state.active = true;
    state.row.classList.add('is-active');
    activeLabel.textContent = state.row.dataset.name;

    if (state.bgTween) state.bgTween.kill();
    state.bgTween = gsap.to(state.bg, {
      scaleY: 1,
      duration: DURATION * 0.78,
      ease: CURTAIN_EASE,
      transformOrigin: '50% 100%',
    });

    gsap.to(state.arrow, { x: 6, y: -4, duration: 0.35, ease: 'power3.out', overwrite: true });

    const count = state.chars.length;
    if (state.enterTween) state.enterTween.kill();
    state.enterTween = gsap.to(state.chars, {
      y: (index, char) => waveY(char, index, count, pointerX),
      rotateZ: (_, char) => waveSkew(char, pointerX),
      scaleY: 1.06,
      duration: DURATION,
      stagger: STAGGER,
      ease: 'back.out(1.6)',
      overwrite: true,
    });
  }

  function updateWave(state, pointerX) {
    if (!state.active) return;
    const count = state.chars.length;
    state.chars.forEach((char, index) => {
      gsap.to(char, {
        y: waveY(char, index, count, pointerX),
        rotateZ: waveSkew(char, pointerX),
        duration: 0.28,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    });
  }

  function deactivate(state) {
    state.active = false;
    state.row.classList.remove('is-active');
    if (state.bgTween) state.bgTween.kill();
    state.bgTween = gsap.to(state.bg, {
      scaleY: 0,
      duration: DURATION * 0.72,
      ease: 'power3.inOut',
      transformOrigin: '50% 0%',
    });

    gsap.to(state.arrow, { x: 0, y: 0, duration: 0.35, ease: 'power3.out', overwrite: true });

    if (state.enterTween) state.enterTween.kill();
    state.enterTween = gsap.to(state.chars, {
      y: 0,
      rotateZ: 0,
      scaleY: 1,
      duration: DURATION * 0.8,
      stagger: STAGGER * 0.6,
      ease: 'power3.out',
      overwrite: true,
    });
  }

  rowStates.forEach((state) => {
    state.row.addEventListener('pointerenter', (event) => {
      rowStates.forEach((other) => {
        if (other !== state && other.active) deactivate(other);
      });
      activate(state, event.clientX);
    });

    state.row.addEventListener('pointermove', (event) => {
      if (!state.active) {
        rowStates.forEach((other) => {
          if (other !== state && other.active) deactivate(other);
        });
        activate(state, event.clientX);
      } else {
        updateWave(state, event.clientX);
      }
    });

    state.row.addEventListener('pointerleave', () => {
      deactivate(state);
      if (!rowStates.some((item) => item.active)) activeLabel.textContent = 'None';
    });

    state.row.addEventListener('click', (event) => event.preventDefault());
  });
});
