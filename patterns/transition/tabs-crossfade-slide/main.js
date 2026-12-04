/**
 * Crossfade-slide tabs. Direction follows tab order: moving to a tab further right makes the
 * outgoing panel drift left as it fades while the incoming panel arrives from the right, and
 * the mirror image when moving left. The incoming panel's pieces rise beat by beat while the
 * underline indicator glides to the new tab.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = 1.1; // seconds the outgoing panel takes to fall back
const IN = 1.5; // seconds the incoming panel takes to settle
const DRIFT = 46; // px panels travel while crossfading
const RISE_STAGGER = 0.12; // seconds between the incoming panel's pieces rising
const INDICATOR = 0.9; // seconds the underline takes to glide
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const indicator = document.querySelector('[data-indicator]');

let active = 0;
let tl = null;

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });

function placeIndicator(instant) {
  const tab = tabs[active];
  gsap.to(indicator, {
    x: tab.offsetLeft,
    width: tab.offsetWidth,
    duration: instant ? 0 : INDICATOR,
    ease: 'power3.inOut',
  });
}

function goTo(next) {
  if (next === active) return;
  if (tl) tl.kill();
  const dir = next > active ? 1 : -1;
  const outgoing = panels[active];
  const incoming = panels[next];
  const rise = incoming.querySelectorAll('[data-rise]');
  active = next;
  tabs.forEach((tab, index) => {
    tab.classList.toggle('active', index === next);
    tab.setAttribute('aria-selected', String(index === next));
  });
  tl = gsap.timeline();
  tl.to(outgoing, { x: -DRIFT * dir, autoAlpha: 0, duration: OUT, ease: 'power2.in' }, 0)
    .fromTo(incoming, { x: DRIFT * dir, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: IN, ease: 'power3.out' }, 0.25)
    .fromTo(rise, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: RISE_STAGGER }, 0.45);
  placeIndicator(false);
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => goTo(index)));
placeIndicator(true);
document.fonts.ready.then(() => placeIndicator(true));
window.addEventListener('resize', () => placeIndicator(true));
