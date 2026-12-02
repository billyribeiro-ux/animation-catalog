/**
 * Nav magnetic: items near the pointer widen and gain weight along the typeface's variable
 * axes and slide a little toward it; the pull falls off with distance, so neighbours lean too.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 230; // px from an item's centre at which its pull reaches zero
const FADE_Y = 90; // px the pointer may drift away from the nav before the pull fades
const WIDTH = [100, 125]; // font width axis at rest and at full pull (percent)
const WEIGHT = [420, 800]; // font weight axis at rest and at full pull
const PULL = 14; // px an item slides toward the pointer at full strength
const SETTLE = { duration: 1.6, ease: 'elastic.out(1, 0.6)' }; // how the stretch arrives
const SLIDE = { duration: 0.6, ease: 'power3.out' }; // how the slide arrives
const WAVE = { size: 0.1, speed: 2.4, phase: 0.9 }; // undulation along the nav while hovered
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const clamp01 = gsap.utils.clamp(0, 1);
const items = [...nav.querySelectorAll('.item')].map((element) => {
  const state = { width: WIDTH[0], pull: 0 };
  return {
    element,
    label: element.querySelector('.label'),
    state,
    center: 0,
    to: {
      width: gsap.quickTo(state, 'width', { ...SETTLE }),
      pull: gsap.quickTo(state, 'pull', { ...SLIDE }),
    },
  };
});
let hovered = false;

// Centres are measured at rest, so an item never chases a position its own stretch moved.
const measure = () => {
  const pageY = window.scrollY;
  items.forEach((item) => {
    const box = item.element.getBoundingClientRect();
    item.center = box.left + box.width / 2 + window.scrollX;
    item.middle = box.top + box.height / 2 + pageY;
    item.half = box.height / 2;
  });
};
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', () => {
  items.forEach((item) => {
    item.to.width(WIDTH[0]);
    item.to.pull(0);
  });
  gsap.delayedCall(0, measure);
});

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer) {
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const away = Math.max(Math.abs(event.clientY + window.scrollY - items[0].middle) - items[0].half, 0);
      const within = clamp01(1 - away / FADE_Y);
      hovered = within > 0;
      items.forEach((item) => {
        const dx = event.clientX + window.scrollX - item.center;
        const edge = clamp01(1 - Math.abs(dx) / RADIUS) * within;
        const strength = edge * edge * (3 - 2 * edge);
        item.to.width(WIDTH[0] + (WIDTH[1] - WIDTH[0]) * strength);
        item.to.pull(Math.sign(dx) * PULL * strength);
      });
    },
    { passive: true },
  );
  window.addEventListener('pointerout', (event) => {
    if (event.relatedTarget) return;
    hovered = false;
    items.forEach((item) => {
      item.to.width(WIDTH[0]);
      item.to.pull(0);
    });
  });

  gsap.ticker.add((time) => {
    items.forEach((item, index) => {
      const stretch = (item.state.width - WIDTH[0]) / (WIDTH[1] - WIDTH[0]);
      const rippled = hovered && !reduced ? stretch + WAVE.size * Math.sin(time * WAVE.speed - index * WAVE.phase) : stretch;
      const s = gsap.utils.clamp(-0.3, 1.3)(rippled);
      item.label.style.fontVariationSettings = `"wdth" ${(WIDTH[0] + (WIDTH[1] - WIDTH[0]) * s).toFixed(2)}, "wght" ${(
        WEIGHT[0] +
        (WEIGHT[1] - WEIGHT[0]) * s
      ).toFixed(1)}`;
      item.element.style.setProperty('--dot', s.toFixed(3));
      gsap.set(item.element, { x: item.state.pull });
    });
  });
}
