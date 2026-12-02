/**
 * Border glow: a coloured spot eases after the pointer and lights the border of whichever card
 * it is over, fading with distance so neighbouring edges pick it up too. While a card is lit
 * the spot breathes and its hue drifts slowly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 360; // px beyond a card's edge at which its glow fades to nothing
const LAG = 0.55; // seconds the spot takes to catch up with the pointer
const FADE = 0.5; // seconds the glow takes to light up or fade out
const RADIUS = 260; // px radius of the spot
const BREATHE = { size: 0.1, speed: 2.6 }; // pulse of the spot's size while a card is lit
const DRIFT = { hue: 55, speed: 1.9 }; // slow hue swing of the glow, in degrees
// ---------------------------------------------------------------------------------------------

const clamp01 = gsap.utils.clamp(0, 1);

const cards = [...document.querySelectorAll('[data-glow]')].map((element) => {
  const glow = { x: 0, y: 0, power: 0 };
  return {
    element,
    glow,
    to: {
      x: gsap.quickTo(glow, 'x', { duration: LAG, ease: 'power3.out' }),
      y: gsap.quickTo(glow, 'y', { duration: LAG, ease: 'power3.out' }),
      power: gsap.quickTo(glow, 'power', { duration: FADE, ease: 'power2.out' }),
    },
  };
});

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

if (finePointer) {
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      cards.forEach(({ element, to }) => {
        const box = element.getBoundingClientRect();
        // Distance from the pointer to the card's edge: zero while it is inside.
        const beyondX = Math.max(box.left - event.clientX, event.clientX - box.right, 0);
        const beyondY = Math.max(box.top - event.clientY, event.clientY - box.bottom, 0);
        to.x(event.clientX - box.left);
        to.y(event.clientY - box.top);
        to.power(clamp01(1 - Math.hypot(beyondX, beyondY) / REACH));
      });
    },
    { passive: true },
  );
  window.addEventListener('pointerout', (event) => {
    if (event.relatedTarget) return;
    cards.forEach(({ to }) => to.power(0));
  });

  gsap.ticker.add((time) => {
    const breathe = Math.sin(time * BREATHE.speed);
    const hue = Math.sin(time * DRIFT.speed) * DRIFT.hue;
    cards.forEach(({ element, glow }) => {
      const style = element.style;
      style.setProperty('--mx', `${glow.x.toFixed(1)}px`);
      style.setProperty('--my', `${glow.y.toFixed(1)}px`);
      style.setProperty('--power', glow.power.toFixed(3));
      style.setProperty('--radius', `${(RADIUS * (1 + BREATHE.size * breathe * glow.power)).toFixed(1)}px`);
      style.setProperty('--hue', `${(hue * glow.power).toFixed(1)}deg`);
    });
  });
}
