/**
 * Bracket Callout Highlight.
 * Key phrases inside an editorial paragraph are framed sequentially by converging corner
 * brackets and a left-to-right marker highlight sweep scrubbed across a ScrollTrigger track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the highlight sequence lags behind scroll
const BRACKET_OFFSET = 10; // px outward start offset of each corner bracket before snapping in
const SWEEP_EASE = 'power2.out'; // easing curve for the horizontal marker highlight expansion
const BRACKET_EASE = 'back.out(1.6)'; // snap curve for the four corner brackets
// ---------------------------------------------------------------------------------------------

const phrases = [...document.querySelectorAll('[data-callout]')];
const notes = [...document.querySelectorAll('[data-note]')];
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');

const cornersOf = (el) => ({
  tl: el.querySelector('.tl'),
  tr: el.querySelector('.tr'),
  bl: el.querySelector('.bl'),
  br: el.querySelector('.br'),
});

// Set initial state outside the scrubbed timeline so scroll 0 renders phrase 1 locked immediately.
phrases.forEach((phrase, index) => {
  const marker = phrase.querySelector('.marker');
  const tag = phrase.querySelector('.tag');
  const { tl, tr, bl, br } = cornersOf(phrase);
  const note = notes[index];

  if (index === 0) {
    gsap.set(marker, { scaleX: 1 });
    gsap.set([tl, tr, bl, br], { opacity: 1, x: 0, y: 0 });
    gsap.set(tag, { opacity: 1, y: 0 });
    gsap.set(note, { opacity: 1, x: 0 });
  } else {
    gsap.set(marker, { scaleX: 0 });
    gsap.set(tl, { opacity: 0, x: -BRACKET_OFFSET, y: -BRACKET_OFFSET });
    gsap.set(tr, { opacity: 0, x: BRACKET_OFFSET, y: -BRACKET_OFFSET });
    gsap.set(bl, { opacity: 0, x: -BRACKET_OFFSET, y: BRACKET_OFFSET });
    gsap.set(br, { opacity: 0, x: BRACKET_OFFSET, y: BRACKET_OFFSET });
    gsap.set(tag, { opacity: 0, y: 6 });
    gsap.set(note, { opacity: 0.28, x: 10 });
  }
});

const remaining = phrases.slice(1);
const slot = 1 / remaining.length;

const timeline = gsap.timeline({
  defaults: { ease: SWEEP_EASE },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = Math.min(phrases.length, 1 + Math.floor(self.progress * remaining.length + 0.35));
      countEl.textContent = `${String(active).padStart(2, '0')} / ${String(phrases.length).padStart(2, '0')}`;
      statusEl.textContent =
        active === phrases.length ? 'All callouts locked' : `Phrase 0${active} locked`;
    },
  },
});

remaining.forEach((phrase, idx) => {
  const start = idx * slot;
  const marker = phrase.querySelector('.marker');
  const tag = phrase.querySelector('.tag');
  const { tl, tr, bl, br } = cornersOf(phrase);
  const note = notes[idx + 1];

  timeline.to(marker, { scaleX: 1, duration: slot * 0.72, ease: SWEEP_EASE }, start);
  timeline.to(
    [tl, tr, bl, br],
    { opacity: 1, x: 0, y: 0, duration: slot * 0.65, ease: BRACKET_EASE },
    start + slot * 0.14
  );
  timeline.to(tag, { opacity: 1, y: 0, duration: slot * 0.42, ease: 'power2.out' }, start + slot * 0.42);
  timeline.to(note, { opacity: 1, x: 0, duration: slot * 0.55, ease: 'power2.out' }, start + slot * 0.18);
});
