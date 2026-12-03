/**
 * Scrubbed vertical word-rotate slot.
 *
 * A clipped one-line window holds a vertical reel of keywords. A single scrubbed timeline maps
 * scroll checkpoints to stepped vertical rolls (moving the inner reel in exact 1/N fractions of
 * its total height with dwell plateaus between transitions) while crossfading companion copy and
 * lighting up the checkpoint rail.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the slot reel lags behind scroll
const ROLL_DURATION = 0.12; // normalized timeline share spent rolling between two words
const ROLL_EASE = 'power3.inOut'; // vertical roll curve inside the slot window
// ---------------------------------------------------------------------------------------------

const reel = document.querySelector('[data-reel]');
const words = [...reel.querySelectorAll('.slot-word')];
const descs = [...document.querySelectorAll('[data-desc]')];
const checkpoints = [...document.querySelectorAll('[data-cp]')];
const railFill = document.querySelector('[data-rail-fill]');
const stepBadge = document.querySelector('[data-step]');
const captionEl = document.querySelector('[data-caption]');

const count = words.length;
const stepPercent = 100 / count; // yPercent per word relative to the full reel height
const transitions = [0.08, 0.30, 0.58, 0.80]; // 4 rolls placing word 0 at 0%, word 2 at 50%, word 4 at 100%

// Set clean initial states outside the scrubbed timeline so scroll 0 renders immediately.
gsap.set(reel, { yPercent: 0 });
descs.forEach((el, i) => {
  gsap.set(el, { autoAlpha: i === 0 ? 1 : 0, y: i === 0 ? 0 : 12 });
});

function setActiveIndex(active) {
  stepBadge.textContent = `${String(active + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  captionEl.textContent = `Checkpoint ${String(active + 1).padStart(2, '0')} — ${words[active].textContent}`;
  checkpoints.forEach((cp, i) => cp.classList.toggle('is-active', i === active));
}

setActiveIndex(0);

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      let active = 0;
      for (let i = 0; i < transitions.length; i++) {
        if (p >= transitions[i] + ROLL_DURATION * 0.5) active = i + 1;
      }
      setActiveIndex(active);
    },
  },
});

// Anchor the full 0–1 timeline span with the continuous rail fill.
tl.to(railFill, { scaleY: 1, duration: 1, ease: 'none' }, 0);

transitions.forEach((at, index) => {
  const next = index + 1;
  tl.to(
    reel,
    {
      yPercent: -next * stepPercent,
      duration: ROLL_DURATION,
      ease: ROLL_EASE,
    },
    at
  );
  tl.to(
    descs[index],
    {
      autoAlpha: 0,
      y: -10,
      duration: ROLL_DURATION * 0.55,
      ease: 'power2.in',
    },
    at
  );
  tl.fromTo(
    descs[next],
    { autoAlpha: 0, y: 12 },
    {
      autoAlpha: 1,
      y: 0,
      duration: ROLL_DURATION * 0.65,
      ease: 'power2.out',
      immediateRender: false,
    },
    at + ROLL_DURATION * 0.35
  );
});
