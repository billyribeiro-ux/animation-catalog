/**
 * The tab container is a viewport whose height is script-owned: on every switch it
 * measures the incoming panel's natural content height and eases the container to it
 * while the two panels crossfade. Nothing gets clipped at the end state — the box
 * always ends exactly the size of its content.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 1.5; // seconds the container takes to reach the new natural height
const EASE = 'power3.inOut';
const FADE = 0.55; // base duration for the content crossfade halves
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const viewport = document.querySelector('.viewport');
const panels = tabs.map((tab) => document.querySelector(`[data-panel="${tab.dataset.tab}"]`));
let current = 0;
let busy = false;

function applyHeight() {
  gsap.set(viewport, { height: panels[current].offsetHeight });
}

document.fonts.ready.then(() => {
  applyHeight();
  window.addEventListener('resize', applyHeight);
});

function select(next) {
  if (next === current || busy) return;
  busy = true;
  const out = panels[current];
  const inn = panels[next];
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));

  gsap.to(viewport, { height: inn.offsetHeight, duration: MORPH, ease: EASE });
  gsap.to(out, { autoAlpha: 0, y: -20, duration: FADE * 0.8, ease: 'power2.in' });
  gsap.fromTo(
    inn,
    { autoAlpha: 0, y: 28 },
    {
      autoAlpha: 1,
      y: 0,
      duration: FADE * 1.5,
      delay: FADE * 0.6,
      ease: 'power2.out',
      onComplete: () => {
        busy = false;
      },
    }
  );
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
