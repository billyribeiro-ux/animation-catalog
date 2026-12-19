/**
 * Shooting-script revisions on a scrubbed timeline. Two page covers flip away on their left
 * edge — white draft, then blue revision — revealing the next color beneath, while the lines
 * changed in each revision roll to their new text under a colored strike bar and margin mark.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the pages lag behind the scroll
const FLIP1_AT = 0.1; // progress where the white draft flips away
const FLIP_DUR = 0.2; // length of one page flip, on the 0-1 timeline
const FLIP2_AT = 0.56; // progress where the blue revision flips away
const SWAP1_AT = 0.14; // progress where the blue revision's changed lines roll
const SWAP2_AT = 0.6; // progress where the pink rewrite's changed lines roll
// ---------------------------------------------------------------------------------------------

const draft = document.querySelector('.page.draft');
const rev1 = document.querySelector('.page.rev1');
const railNum = document.querySelector('[data-readout]');
const railFill = document.querySelector('[data-fill]');

gsap.set('.bar', { scaleX: 0, transformOrigin: 'left center' });
gsap.set('.mark', { autoAlpha: 0 });
gsap.set([draft, rev1], { rotationY: 0, transformOrigin: '12% 50%' });
gsap.set('.ledger .row.b, .ledger .row.p', { opacity: 0.38 });

const state = { p: 0 };
const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      railNum.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(railFill, { scaleX: self.progress });
    },
  },
});

// A full-length proxy tween keeps the timeline's duration at exactly 1, so every position
// below is a scroll fraction.
tl.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

// First revision: the white draft flips away and the blue page's changed lines roll.
tl.to(draft, { rotationY: -118, duration: FLIP_DUR, ease: 'power2.in' }, FLIP1_AT);
tl.to('.c1 .roll', { yPercent: -50, duration: 0.1, stagger: 0.015, ease: 'power2.inOut' }, SWAP1_AT);
tl.to('.c1 .bar', { scaleX: 1, duration: 0.1, stagger: 0.015, ease: 'none' }, SWAP1_AT + 0.01);
tl.to('.c1 .mark', { autoAlpha: 1, duration: 0.06, stagger: 0.015 }, SWAP1_AT + 0.02);
tl.to('.ledger .row.w', { opacity: 0.38, duration: 0.06 }, SWAP1_AT);
tl.to('.ledger .row.b', { opacity: 1, duration: 0.06 }, SWAP1_AT);

// Second revision: the blue page flips away and the pink rewrite's changed lines roll.
tl.to(rev1, { rotationY: -118, duration: FLIP_DUR, ease: 'power2.in' }, FLIP2_AT);
tl.to('.c2 .roll', { yPercent: -50, duration: 0.1, stagger: 0.015, ease: 'power2.inOut' }, SWAP2_AT);
tl.to('.c2 .bar', { scaleX: 1, duration: 0.1, stagger: 0.015, ease: 'none' }, SWAP2_AT + 0.01);
tl.to('.c2 .mark', { autoAlpha: 1, duration: 0.06, stagger: 0.015 }, SWAP2_AT + 0.02);
tl.to('.ledger .row.b', { opacity: 0.38, duration: 0.06 }, SWAP2_AT);
tl.to('.ledger .row.p', { opacity: 1, duration: 0.06 }, SWAP2_AT);
