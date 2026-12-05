/**
 * Dictionary entry build. The headword sits on the page from the start; one scrubbed
 * timeline assembles the rest of the entry as the reader scrolls — the pronunciation
 * settles into its tracking, hairline rules draw across, and each numbered sense stacks in
 * below the last. All positions are explicit times on a 0–1 timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the entry lags behind the scroll
const RISE = 16;   // px each block travels up while it fades in
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const hw = document.querySelector('[data-hw]');
  const phon = document.querySelector('[data-phon]');
  const rule0 = document.querySelector('[data-rule0]');
  const pos = document.querySelector('[data-pos]');
  const usage = document.querySelector('[data-usage]');
  const colophon = document.querySelector('[data-colophon]');

  // Split the headword into masked characters by hand: a single word, so a re-split on
  // resize would change nothing.
  const text = hw.textContent.trim();
  hw.textContent = '';
  const chars = [...text].map((ch) => {
    const m = document.createElement('span');
    m.className = 'm';
    const i = document.createElement('i');
    i.textContent = ch;
    m.appendChild(i);
    hw.appendChild(m);
    return i;
  });

  const tl = gsap.timeline({
    defaults: { duration: 1, ease: 'power2.out' },
    scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  // The headword must be readable at scroll 0, so its rise does not pre-render a hidden
  // state: the playhead picks it up on the first nudge of the wheel.
  tl.from(chars, { yPercent: 114, stagger: 0.011, duration: 0.15, ease: 'power3.out', immediateRender: false }, 0.005)
    .from(phon, { autoAlpha: 0, letterSpacing: '0.55em', duration: 0.08 }, 0.13)
    .to(rule0, { scaleX: 1, duration: 0.06, ease: 'power1.inOut' }, 0.19)
    .from(pos, { autoAlpha: 0, y: RISE, duration: 0.08 }, 0.22);

  document.querySelectorAll('[data-sense]').forEach((sense, index) => {
    const at = 0.34 + index * 0.125;
    tl.to(sense.querySelector('.rule'), { scaleX: 1, duration: 0.05, ease: 'power1.inOut' }, at)
      .from(sense, { autoAlpha: 0, y: RISE, duration: 0.09 }, at + 0.01);
  });

  tl.to(usage.querySelector('.rule'), { scaleX: 1, duration: 0.05, ease: 'power1.inOut' }, 0.83)
    .from(usage, { autoAlpha: 0, y: RISE, duration: 0.08 }, 0.85)
    .from(colophon, { autoAlpha: 0, duration: 0.05 }, 0.93);
});
