/**
 * Staggered Column Curtain.
 *
 * Six full-height dark matte columns drop downward in staggered beats along a single
 * scrubbed ScrollTrigger timeline, gradually unveiling a full-bleed photograph that
 * gently settles into scale beneath them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // scroll smoothing lag in seconds
const COLUMN_DURATION = 0.52; // share of total timeline each column spends dropping
const PHOTO_START_SCALE = 1.09; // subtle zoom-out as the curtain opens
const INITIAL_PEEK_PCT = 6; // slight top reveal on the first column so the plate is hinted
// ---------------------------------------------------------------------------------------------

const columns = gsap.utils.toArray('[data-col]');
const photo = document.querySelector('[data-photo]');
const coverTitle = document.querySelector('[data-cover-title]');
const caption = document.querySelector('[data-caption]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

// Set explicit initial state before constructing the scrubbed timeline.
gsap.set(photo, { scale: PHOTO_START_SCALE });
columns.forEach((col, i) => {
  gsap.set(col, { yPercent: i === 0 ? INITIAL_PEEK_PCT : 0 });
});
gsap.set(coverTitle, { autoAlpha: 1, y: 0 });
gsap.set(caption, { autoAlpha: 0, y: 14 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      gsap.set(fillEl, { scaleX: p });
      const dropped = Math.min(columns.length, Math.floor(p * (columns.length + 0.5)));
      if (p < 0.08) statusEl.textContent = 'CURTAIN CLOSED · 06 BAYS';
      else if (p < 0.94) statusEl.textContent = `DROPPING BAYS · 0${dropped} / 06`;
      else statusEl.textContent = 'FULL BLEED · UNVEILED';
    },
  },
});

const maxStart = 1 - COLUMN_DURATION;
const step = maxStart / Math.max(1, columns.length - 1);

columns.forEach((col, index) => {
  timeline.to(
    col,
    {
      yPercent: 102,
      duration: COLUMN_DURATION,
      ease: 'power2.inOut',
    },
    index * step
  );
});

timeline.to(photo, { scale: 1, duration: 1, ease: 'power1.out' }, 0);
timeline.to(coverTitle, { autoAlpha: 0, y: -26, duration: 0.36, ease: 'power2.in' }, 0.32);
timeline.to(caption, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, 0.68);
