/**
 * Monthly / yearly pricing toggle. The switch thumb is re-parented into the chosen option and
 * Flip carries it there, stretching from one label's width to the other's. Every price and
 * caption is two stacked values behind a one-line mask: the stack rolls by one line while a
 * blur peaks mid-roll, so one figure dissolves into the next instead of swapping.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const THUMB = 0.5; // seconds for the thumb to slide and stretch to the chosen option
const THUMB_EASE = 'power3.out';
const ROLL = 1.15; // seconds for a value to roll from the monthly to the yearly figure
const ROLL_EASE = 'power2.inOut';
const BLUR = 5; // px of blur at the middle of the roll, where one figure dissolves into the next
// ---------------------------------------------------------------------------------------------

const options = gsap.utils.toArray('[data-bill]');
const thumb = document.querySelector('[data-thumb]');
const rolls = gsap.utils.toArray('[data-roll]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

function setBilling(mode) {
  const chosen = options.find((option) => option.dataset.bill === mode);
  if (!chosen || chosen.contains(thumb)) return;

  const state = Flip.getState(thumb);
  chosen.appendChild(thumb);
  Flip.from(state, { duration: seconds(THUMB), ease: THUMB_EASE });
  options.forEach((option) => option.setAttribute('aria-checked', String(option === chosen)));

  rolls.forEach((roll) => {
    gsap.to(roll.firstElementChild, { yPercent: mode === 'yearly' ? -50 : 0, duration: seconds(ROLL), ease: ROLL_EASE });
    gsap.fromTo(
      roll.querySelectorAll('.roll__row'),
      { filter: 'blur(0px)' },
      {
        keyframes: [
          { filter: `blur(${BLUR}px)`, duration: seconds(ROLL) / 2 },
          { filter: 'blur(0px)', duration: seconds(ROLL) / 2 },
        ],
      },
    );
  });
}

options.forEach((option) => option.addEventListener('click', () => setBilling(option.dataset.bill)));
