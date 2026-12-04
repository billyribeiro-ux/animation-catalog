/**
 * Clip-path wipe tabs. The incoming chapter sits above the current one and is revealed left
 * to right with an animated clip-path inset; a glowing edge line tracks the wipe while the
 * outgoing chapter scales up slightly behind it like paper under a squeegee. Text inside the
 * incoming chapter rises once the wipe has mostly passed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 1.7; // seconds the incoming chapter takes to wipe across
const PUSH_BACK = 1.045; // scale the outgoing chapter drifts to behind the wipe
const RISE_STAGGER = 0.12; // seconds between the incoming chapter's text pieces rising
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tabs = [...document.querySelectorAll('[data-chapter]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const edge = document.querySelector('[data-edge]');

let active = 0;
let tl = null;

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });

function settle(outgoing, incoming) {
  gsap.set(outgoing, { autoAlpha: 0, scale: 1 });
  gsap.set(incoming, { zIndex: 2 });
  gsap.set(edge, { x: 0, opacity: 0 });
}

function goTo(next) {
  if (next === active) return;
  if (tl) tl.kill();
  const outgoing = panels[active];
  const incoming = panels[next];
  const rise = incoming.querySelectorAll('[data-rise]');
  active = next;
  tabs.forEach((tab, index) => {
    tab.classList.toggle('active', index === next);
    tab.setAttribute('aria-selected', String(index === next));
  });
  gsap.set(incoming, { autoAlpha: 1, zIndex: 3, clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(outgoing, { zIndex: 2 });
  tl = gsap.timeline({ onComplete: () => settle(outgoing, incoming) });
  tl.set(edge, { x: 0, opacity: 1 }, 0)
    .fromTo(
      incoming,
      { clipPath: 'inset(0% 100% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE, ease: EASE },
      0
    )
    .to(edge, { x: stage.offsetWidth, duration: WIPE, ease: EASE }, 0)
    .to(outgoing, { scale: PUSH_BACK, duration: WIPE, ease: EASE }, 0)
    .to(edge, { opacity: 0, duration: 0.15 }, WIPE - 0.1)
    .fromTo(rise, { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: RISE_STAGGER }, WIPE * 0.5);
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => goTo(index)));
