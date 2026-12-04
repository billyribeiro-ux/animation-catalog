/**
 * Direction-aware tab slide.
 *
 * Each panel keeps a resting spot off-stage; the side it enters from depends on the direction
 * you traveled in the tab order. Moving forward slides the new panel in from the right while
 * the old one drifts out left; moving back runs the same choreography mirrored. The underline
 * indicator travels with the same duration and easing, so the whole bar moves as one piece.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the panel swap
const EASE = 'power3.inOut'; // shared by panel, outgoing drift and indicator
const OFFSTAGE = 108; // xPercent where a panel waits off-stage
const EXIT_DRIFT = -34; // xPercent the outgoing panel drifts toward
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-tabs]');
const tabs = [...nav.querySelectorAll('.tab')];
const panels = [...document.querySelectorAll('[data-panel]')];
const indicator = document.querySelector('[data-indicator]');

let current = 0;

panels.forEach((panel, i) => {
  gsap.set(panel, i === 0 ? { xPercent: 0, autoAlpha: 1 } : { xPercent: OFFSTAGE, autoAlpha: 0 });
});

function placeIndicator(animate) {
  const tab = tabs[current];
  const tween = { x: tab.offsetLeft, width: tab.offsetWidth };
  if (animate) gsap.to(indicator, { ...tween, duration: DURATION, ease: EASE });
  else gsap.set(indicator, tween);
}

function go(next) {
  if (next === current) return;
  const dir = next > current ? 1 : -1;
  const outPanel = panels[current];
  const inPanel = panels[next];

  gsap.killTweensOf([outPanel, inPanel]);
  gsap.set(inPanel, { zIndex: 2 });
  gsap.set(outPanel, { zIndex: 1 });

  gsap.to(outPanel, { xPercent: EXIT_DRIFT * dir, autoAlpha: 0, duration: DURATION, ease: EASE });
  gsap.fromTo(inPanel, { xPercent: OFFSTAGE * dir, autoAlpha: 1 }, { xPercent: 0, duration: DURATION, ease: EASE });

  tabs.forEach((tab, i) => tab.classList.toggle('is-active', i === next));
  current = next;
  placeIndicator(true);
}

// Any click on the bar resolves to the nearest tab, so clicks that land between tabs still work.
nav.addEventListener('click', (event) => {
  const x = event.clientX - nav.getBoundingClientRect().left;
  let best = 0;
  let bestDistance = Infinity;
  tabs.forEach((tab, i) => {
    const center = tab.offsetLeft + tab.offsetWidth / 2;
    const distance = Math.abs(center - x);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  go(best);
});

window.addEventListener('resize', () => placeIndicator(false));

document.fonts.ready.then(() => placeIndicator(false));

function tickClock() {
  const now = new Date();
  const stamp = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
  document.querySelector('[data-clock]').textContent = stamp;
}
tickClock();
setInterval(tickClock, 1000);
