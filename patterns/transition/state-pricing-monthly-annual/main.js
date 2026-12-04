/**
 * Billing toggle: the switch thumb glides, every price digit rolls vertically inside its own
 * clipped column between the monthly and annual figures, the "billed" captions swap, and a
 * "Save 20%" badge pops in beside the Annual label.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 1.4;  // seconds one digit column takes to roll
const ROLL_STAGGER = 0.06;  // seconds between digit columns
const CARD_STAGGER = 0.12;  // seconds between pricing cards
const ROLL_EASE = 'power3.inOut';
const BADGE_AT = 0.9;       // seconds after the toggle before the Save 20% badge pops
const BADGE_POP = 0.55;     // seconds the badge pop takes
// ---------------------------------------------------------------------------------------------

const switchEl = document.querySelector('[data-switch]');
const thumb = switchEl.querySelector('[data-thumb]');
const monthlyLabel = document.querySelector('[data-monthly-label]');
const annualLabel = document.querySelector('[data-annual-label]');
const save = document.querySelector('[data-save]');
const cards = [...document.querySelectorAll('[data-card]')];

let annual = false;

// One clipped column per digit with the monthly and annual figures stacked inside.
const columnsByCard = cards.map((card) => {
  const digits = card.querySelector('[data-digits]');
  const monthly = digits.dataset.monthly;
  const yearly = digits.dataset.annual;
  const stacks = [];
  [...monthly].forEach((ch, i) => {
    const digit = document.createElement('span');
    digit.className = 'digit';
    const stack = document.createElement('span');
    stack.className = 'stack';
    const a = document.createElement('span');
    a.className = 'cell';
    a.textContent = ch;
    const b = document.createElement('span');
    b.className = 'cell';
    b.textContent = yearly[i];
    stack.append(a, b);
    digit.append(stack);
    digits.append(digit);
    stacks.push(stack);
  });
  return stacks;
});

gsap.set(save, { autoAlpha: 0, scale: 0.6, y: 6 });

function setBilling(next) {
  if (next === annual) return;
  annual = next;
  switchEl.classList.toggle('on', next);
  switchEl.setAttribute('aria-checked', String(next));
  monthlyLabel.classList.toggle('on', !next);
  annualLabel.classList.toggle('on', next);
  gsap.to(thumb, { x: next ? 28 : 0, duration: 0.45, ease: 'back.out(1.6)', overwrite: 'auto' });

  cards.forEach((card, i) => {
    const delay = 0.1 + i * CARD_STAGGER;
    columnsByCard[i].forEach((stack, d) => {
      gsap.to(stack, { yPercent: next ? -50 : 0, duration: ROLL_DURATION, ease: ROLL_EASE, delay: delay + d * ROLL_STAGGER, overwrite: 'auto' });
    });
    const billed = card.querySelector('[data-billed]');
    gsap.to(billed, {
      autoAlpha: 0, y: next ? -5 : 5, duration: 0.22, delay: delay + 0.35, overwrite: 'auto',
      onComplete() {
        billed.textContent = next ? 'billed yearly' : 'billed monthly';
        gsap.fromTo(billed, { autoAlpha: 0, y: next ? 5 : -5 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' });
      },
    });
  });

  if (next) {
    gsap.fromTo(save, { autoAlpha: 0, scale: 0.6, y: 6 }, { autoAlpha: 1, scale: 1, y: 0, duration: BADGE_POP, ease: 'back.out(2.2)', delay: BADGE_AT, overwrite: 'auto' });
  } else {
    gsap.to(save, { autoAlpha: 0, scale: 0.6, y: 6, duration: 0.25, ease: 'power2.in', overwrite: 'auto' });
  }
}

switchEl.addEventListener('click', () => setBilling(!annual));
monthlyLabel.addEventListener('click', () => setBilling(false));
annualLabel.addEventListener('click', () => setBilling(true));

gsap.from('header > *', { y: 22, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08 });
gsap.from('.toggle-row', { y: 18, autoAlpha: 0, duration: 0.6, ease: 'power3.out', delay: 0.2 });
gsap.from('[data-card]', { y: 30, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09, delay: 0.25 });
