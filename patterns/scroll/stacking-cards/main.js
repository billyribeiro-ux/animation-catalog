/**
 * Stacking cards. The deck section pins while one scrubbed timeline slides each card up over the
 * pile; the cards already in the pile scale down toward their top edge and dim a shade more for
 * every card that lands on them. The finished deck holds, then the pin releases.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the deck lags behind the scroll
const SHRINK = 0.05; // scale a card loses for each card stacked on top of it
const SHADE = 0.16; // dimming a card gains for each card stacked on top of it
const HOLD = 0.35; // viewports of scroll the finished deck stays pinned
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const cards = [...deck.querySelectorAll('.card')];
const readout = deck.querySelector('[data-step]');
const ticks = [...deck.querySelectorAll('.ticks i')];
const pad = (index) => String(index).padStart(2, '0');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  deck.classList.add('reduced');
} else {
  gsap.set(cards, { transformOrigin: '50% 0%' });
  gsap.set(cards.slice(1), { yPercent: 100, autoAlpha: 1 }); // waiting just below the viewport

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: deck,
      start: 'top top',
      end: () => `+=${(cards.length - 1 + HOLD) * window.innerHeight}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        const step = Math.min(cards.length - 1, Math.floor(self.progress * (cards.length - 1 + HOLD)));
        readout.textContent = `${pad(step + 1)} / ${pad(cards.length)}`;
        ticks.forEach((tick, index) => tick.classList.toggle('is-on', index <= step));
      },
    },
  });

  cards.forEach((card, index) => {
    if (!index) return;
    const at = index - 1; // one viewport of scroll per card
    timeline.fromTo(card, { yPercent: 100 }, { yPercent: 0, duration: 1 }, at);
    cards.slice(0, index).forEach((below, depth) => {
      const buried = index - depth; // cards resting on top of it once this one has landed
      timeline.to(below, { scale: 1 - SHRINK * buried }, at);
      timeline.to(below.querySelector('.shade'), { opacity: Math.min(SHADE * buried, 0.5) }, at);
    });
  });

  timeline.to({}, { duration: HOLD }, cards.length - 1); // the finished deck holds before release
}
