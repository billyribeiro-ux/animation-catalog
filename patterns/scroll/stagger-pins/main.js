/**
 * Stagger pins: every row of an index list pins in turn under a sticky header, holds for PIN
 * pixels of scroll while it "lights up", then releases so the next row can slide up and take
 * the slot. Each row carries its own ScrollTrigger with `pin: true`, which adds a spacer the
 * exact length of the hold, so the rows stay one scroll-length apart in the document.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIN = 200; // px of scroll each row stays pinned before releasing
const SLOT = 200; // px from the viewport top where a row pins (sticky bar height + breathing room)
const SCRUB = 0.5; // seconds the row's animation lags behind the scroll
const HOLD_END = 0.88; // fraction of the pin distance by which the row is fully lit
const REST = { scale: 0.78, opacity: 0.5, zoom: 1.3, title: '#a9a192', index: '#c9c1b1' }; // waiting row
const LIT = { title: '#17150f', index: '#d1451b' }; // held row
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (value) => String(value).padStart(2, '0');

const lightUp = (row) => {
  gsap.set(row.querySelector('.row__media'), { scale: 1, opacity: 1, filter: 'grayscale(0)' });
  gsap.set(row.querySelector('img'), { scale: 1 });
  gsap.set(row.querySelector('.row__title'), { color: LIT.title });
  gsap.set(row.querySelector('.row__index'), { color: LIT.index });
  gsap.set(row.querySelectorAll('.row__text, .row__meta'), { opacity: 1, y: 0 });
  gsap.set([row.querySelector('.row__bar'), row.querySelector('.row__sweep')], { scaleX: 1, scaleY: 1 });
};

if (reduced) {
  rows.forEach(lightUp);
} else {
  rows.forEach((row, index) => {
    const timeline = gsap.timeline({
      defaults: { duration: HOLD_END, ease: 'none' },
      scrollTrigger: {
        trigger: row,
        start: `top ${SLOT}px`,
        end: `+=${PIN}`,
        pin: true,
        scrub: SCRUB,
        onToggle(self) {
          if (self.isActive) count.textContent = pad(index + 1);
        },
        onUpdate(self) {
          if (self.isActive) gsap.set(fill, { scaleX: self.progress });
        },
      },
    });
    timeline
      .fromTo(
        row.querySelector('.row__media'),
        { scale: REST.scale, opacity: REST.opacity, filter: 'grayscale(1)' },
        { scale: 1, opacity: 1, filter: 'grayscale(0)', ease: 'power2.out' },
        0,
      )
      .fromTo(row.querySelector('img'), { scale: REST.zoom }, { scale: 1, ease: 'power2.out' }, 0)
      .fromTo(row.querySelector('.row__bar'), { scaleY: 0 }, { scaleY: 1, ease: 'power2.inOut' }, 0)
      .fromTo(row.querySelector('.row__sweep'), { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
      .fromTo(row.querySelector('.row__title'), { color: REST.title }, { color: LIT.title, ease: 'power1.inOut' }, 0.08)
      .fromTo(row.querySelector('.row__index'), { color: REST.index }, { color: LIT.index, ease: 'power1.inOut' }, 0.08)
      .fromTo(
        row.querySelectorAll('.row__text, .row__meta'),
        { opacity: 0.55, y: 14 },
        { opacity: 1, y: 0, ease: 'power2.out' },
        0.12,
      );
  });
}
