/**
 * Billing-cycle switch with a springing discount badge. Choosing Annual glides the white
 * thumb across, springs a "Save 20%" pill out of the Annual label on an elastic overshoot,
 * rolls the headline price down to the discounted figure and swaps the billing caption
 * through a clipped line. Monthly reverses everything, badge first.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THUMB_TIME = 0.5; // seconds for the thumb to glide across
const BADGE_AT = 0.25; // when the badge starts springing, in seconds
const BADGE_TIME = 0.75; // seconds of elastic badge spring
const PRICE_AT = 0.25; // when the price starts rolling
const PRICE_TIME = 1.1; // seconds for the price to roll to the new figure
const CAPTION_AT = 0.55; // when the billing caption swaps
const LABEL_ON = '#2b2820';
const LABEL_OFF = '#9a9482';
// ---------------------------------------------------------------------------------------------

const cycle = document.querySelector('.cycle');
const thumb = cycle.querySelector('.cycle-thumb');
const monthlyBtn = cycle.querySelector('[data-cycle="monthly"]');
const annualBtn = cycle.querySelector('[data-cycle="annual"]');
const badge = document.querySelector('[data-badge]');
const priceEl = document.querySelector('[data-price]');
const capMonthly = document.querySelector('[data-bill-monthly]');
const capAnnual = document.querySelector('[data-bill-annual]');
const card = document.querySelector('.card');

const price = { value: 24 };
const travel = annualBtn.offsetLeft - monthlyBtn.offsetLeft;

gsap.set(thumb, { x: 0 });
gsap.set(monthlyBtn, { color: LABEL_ON });
gsap.set(annualBtn, { color: LABEL_OFF });
gsap.set(badge, { scale: 0, rotation: -14, y: 10 });
gsap.set(capAnnual, { yPercent: 110 });

const toAnnual = gsap.timeline({ paused: true });
toAnnual
  .to(thumb, { x: travel, duration: THUMB_TIME, ease: 'power3.inOut' }, 0)
  .to(monthlyBtn, { color: LABEL_OFF, duration: 0.35 }, 0)
  .to(annualBtn, { color: LABEL_ON, duration: 0.35 }, 0)
  .fromTo(
    badge,
    { scale: 0, rotation: -14, y: 10 },
    { scale: 1, rotation: -2, y: 0, duration: BADGE_TIME, ease: 'elastic.out(1, 0.5)', immediateRender: false },
    BADGE_AT
  )
  .to(
    price,
    {
      value: 19,
      duration: PRICE_TIME,
      ease: 'power2.inOut',
      snap: { value: 1 },
      onUpdate: () => {
        priceEl.textContent = String(Math.round(price.value));
      },
    },
    PRICE_AT
  )
  .to(capMonthly, { yPercent: -110, duration: 0.5, ease: 'power2.inOut' }, CAPTION_AT)
  .fromTo(capAnnual, { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: 'power2.inOut', immediateRender: false }, CAPTION_AT)
  .to(card, { borderColor: 'rgba(30, 138, 91, 0.5)', duration: 0.8, ease: 'power1.inOut' }, 0.3);

let annual = false;
cycle.addEventListener('click', () => {
  annual = !annual;
  if (annual) toAnnual.play();
  else toAnnual.reverse();
});
