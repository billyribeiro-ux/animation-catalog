/**
 * Big play button morph: the play triangle morphs into the first pause bar with MorphSVGPlugin
 * while the second bar scales in, the dashed ring spins (faster while playing), the caption
 * slides between states, and a timecode ticker runs so the page always breathes.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_SECONDS = 1.55; // seconds the triangle takes to become the first pause bar
const BAR_SECONDS = 0.95; // seconds the second pause bar takes to grow in
const BAR_DELAY = 0.48; // seconds the second bar waits after the morph starts
const RING_SECONDS = 9; // seconds per revolution of the dashed ring while idle
const PLAY_RING_SECONDS = 3.2; // seconds per revolution while "playing"
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-play-btn]');
const glyph = document.querySelector('[data-glyph]');
const barA = document.querySelector('[data-bar-a]');
const barB = document.querySelector('[data-bar-b]');
const linePlay = document.querySelector('[data-line-play]');
const linePause = document.querySelector('[data-line-pause]');
const ring = document.querySelector('[data-ring]');
const clock = document.querySelector('[data-clock]');
const backdrop = document.querySelector('[data-backdrop]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bar geometry as a path so the triangle has a morph destination of the same family.
const BAR_A_PATH = 'M26 13 L33 13 L33 35 L26 35 Z';

gsap.set(barA, { scaleX: 0, transformOrigin: '50% 50%' });
gsap.set(barB, { scaleX: 0, transformOrigin: '50% 50%' });
gsap.set(linePause, { autoAlpha: 0, yPercent: 40 });

const morph = gsap.timeline({ paused: true });
morph.to(glyph, { morphSVG: BAR_A_PATH, duration: MORPH_SECONDS, ease: 'power4.inOut' }, 0);
morph.to(barA, { scaleX: 1, duration: BAR_SECONDS * 0.7, ease: 'power3.out' }, BAR_DELAY);
morph.to(barB, { scaleX: 1, duration: BAR_SECONDS, ease: 'back.out(1.8)' }, BAR_DELAY + 0.12);
morph.to(linePlay, { autoAlpha: 0, yPercent: -40, duration: 0.45, ease: 'power2.in' }, 0);
morph.fromTo(linePause, { autoAlpha: 0, yPercent: 40 }, { autoAlpha: 1, yPercent: 0, duration: 0.55, ease: 'power2.out' }, 0.4);

let playing = false;
const ringSpin = gsap.to(ring, { rotation: 360, duration: RING_SECONDS, repeat: -1, ease: 'none' });
gsap.fromTo(
  backdrop,
  { scale: 1.02 },
  { scale: 1.09, duration: 18, yoyo: true, repeat: -1, ease: 'sine.inOut' },
);

function setState(next) {
  playing = next;
  button.setAttribute('aria-pressed', String(playing));
  button.setAttribute('aria-label', playing ? 'Pause showreel' : 'Play showreel');
  gsap.to(ringSpin, { timeScale: playing ? RING_SECONDS / PLAY_RING_SECONDS : 1, duration: 0.6 });
  if (reduced) {
    morph.progress(playing ? 1 : 0);
  } else if (playing) {
    morph.play();
  } else {
    morph.reverse();
  }
}

button.addEventListener('click', () => setState(!playing));

// Wall-clock timecode ticker keeps the footer alive between captures.
const start = performance.now();
gsap.ticker.add(() => {
  const total = Math.floor((performance.now() - start) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (v) => String(v).padStart(2, '0');
  clock.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
});
