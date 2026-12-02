/**
 * Number tween: figures set inside a sentence and a ledger count from zero to their values while
 * the section stays pinned. The scroll scrubs the count, so the reader sets the pace.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 'power1.inOut'; // counting curve, symmetric so the halfway frame reads as half
const STAGGER = 0.05; // offset between figures so they finish one after another
const HOLD = 0.4; // share of the track the finished figures hold before the pin releases
const SCRUB = 0.6; // seconds the count lags behind the scroll
// ---------------------------------------------------------------------------------------------

const numbers = [...document.querySelectorAll('.num')].map((el) => ({
  el,
  to: Number(el.dataset.count),
  decimals: Number(el.dataset.decimals ?? 0),
  value: 0,
}));

const format = ({ value, decimals }) =>
  value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const render = (number, value) => {
  number.el.textContent = format({ value, decimals: number.decimals });
};

document.fonts.ready.then(() => {
  // Reserve each figure's final width so the sentence never rewraps while it counts.
  numbers.forEach((number) => {
    render(number, number.to);
    number.el.style.minWidth = `${Math.ceil(number.el.getBoundingClientRect().width)}px`;
    render(number, 0);
  });

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    numbers.forEach((number) => render(number, number.to));
    return;
  }

  gsap
    .timeline({
      scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    })
    .to(numbers, {
      value: (index, target) => target.to,
      duration: 1,
      ease: EASE,
      stagger: STAGGER,
      onUpdate() {
        numbers.forEach((number) => render(number, number.value));
      },
    })
    .to({ t: 0 }, { t: 1, duration: HOLD, ease: 'none' }); // hold the finished tally
});
