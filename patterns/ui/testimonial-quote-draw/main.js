/**
 * Editorial testimonial quote mark drawn on scroll with GSAP DrawSVGPlugin.
 *
 * Twin calligraphic open-quote paths trace themselves across faint blueprint guides as the
 * reader scrolls, filling their inner bowls and extending the ruled divider beside the author.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import DrawSVGPlugin from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the ink draw lags behind scroll position
const INITIAL_INK = 8; // percent of the first quote stroke already inked at scroll 0
const SECOND_OFFSET = 0.24; // timeline offset before the second comma stroke starts drawing
const BOWL_DELAY = 0.72; // timeline position when the warm interior bowl fills appear
// ---------------------------------------------------------------------------------------------

const stroke0 = document.querySelector('[data-stroke="0"]');
const stroke1 = document.querySelector('[data-stroke="1"]');
const bowls = [...document.querySelectorAll('[data-bowl]')];
const rule = document.querySelector('[data-rule]');
const quoteEl = document.querySelector('[data-quote]');
const authorEl = document.querySelector('[data-author]');
const readout = document.querySelector('[data-readout]');
const nameEl = document.querySelector('[data-name]');
const roleEl = document.querySelector('[data-role]');
const issueEl = document.querySelector('[data-issue]');
const pickBtns = [...document.querySelectorAll('[data-pick]')];

const QUOTES = [
  {
    html: 'Every detail of the release felt considered — as if the typography itself paused to let the reader <em>breathe</em> before the next chapter began.',
    name: 'Elena Marchetti',
    role: 'Creative Director, Studio Forma Milan',
    issue: 'Monograph Edition · Milan 2026',
  },
  {
    html: 'We cut onboarding friction in half without adding a single tooltip. The craft speaks with a <em>quiet authority</em> our customers notice immediately.',
    name: 'Kenji Takahashi',
    role: 'Head of Product, Kanso Instruments',
    issue: 'Industrial Design Annual · Tokyo',
  },
  {
    html: 'Rarely does a digital flagship carry the tactile warmth of print. Our conversion rose while time on story pages nearly <em>doubled</em>.',
    name: 'Signe Holm',
    role: 'Founder, Atelier Nord Copenhagen',
    issue: 'Nordic Commerce Review · Issue 11',
  },
];

// Set explicit starting states before constructing the scrubbed timeline.
gsap.set(stroke0, { drawSVG: `0% ${INITIAL_INK}%` });
gsap.set(stroke1, { drawSVG: '0%' });
gsap.set(rule, { drawSVG: '0%' });
gsap.set(bowls, { scale: 0.55, opacity: 0, transformOrigin: '50% 50%' });
gsap.set(quoteEl, { opacity: 0.42, y: 14 });
gsap.set(authorEl, { opacity: 0.5, y: 12 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(INITIAL_INK + self.progress * (100 - INITIAL_INK));
      readout.textContent = `INK ${String(pct).padStart(3, '0')}%`;
    },
  },
});

timeline
  .to(stroke0, { drawSVG: '0% 100%', duration: 0.66, ease: 'power1.inOut' }, 0)
  .to(stroke1, { drawSVG: '0% 100%', duration: 0.66, ease: 'power1.inOut' }, SECOND_OFFSET)
  .to(rule, { drawSVG: '0% 100%', duration: 0.72, ease: 'power2.inOut' }, 0.16)
  .to(quoteEl, { opacity: 1, y: 0, duration: 0.68, ease: 'power2.out' }, 0.12)
  .to(authorEl, { opacity: 1, y: 0, duration: 0.52, ease: 'power2.out' }, 0.42)
  .to(bowls, { scale: 1, opacity: 1, duration: 0.28, stagger: 0.08, ease: 'back.out(1.4)' }, BOWL_DELAY);

pickBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = QUOTES[Number(btn.dataset.pick)];
    pickBtns.forEach((b) => b.classList.toggle('active', b === btn));
    gsap.fromTo(
      [quoteEl, authorEl],
      { opacity: 0.25, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: 0.48,
        stagger: 0.08,
        ease: 'power2.out',
        onStart() {
          quoteEl.innerHTML = item.html;
          nameEl.textContent = item.name;
          roleEl.textContent = item.role;
          issueEl.textContent = item.issue;
        },
      }
    );
  });
});
