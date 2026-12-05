/**
 * Shared-element icon flight. Clicking a bottom tab swaps the panel and launches a clone of the
 * tab's icon on an arcing flight across the screen; the header slot's ring catches it, adopts
 * the icon, and flashes once. Clicking the header slot flies the icon back home to its tab.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT_TIME = 1.4; // seconds the icon spends in the air
const FLIGHT_DELAY = 0.15; // seconds before the icon launches
const ARC_LIFT = 130; // pixels the flight arcs above the straight line
const SWAP_TIME = 0.6; // seconds the arriving panel takes to enter
// ---------------------------------------------------------------------------------------------

const tabs = {};
document.querySelectorAll('.tab').forEach((tab) => { tabs[tab.dataset.tab] = tab; });
const panels = {};
document.querySelectorAll('.panel').forEach((panel) => { panels[panel.dataset.panel] = panel; });

const catchEl = document.querySelector('[data-catch]');
const slotIcon = document.querySelector('[data-slot-icon]');
const ring = document.querySelector('[data-ring]');

let active = 'journal';
let flying = false;

gsap.set(panels.collection, { autoAlpha: 0, y: 26 });
gsap.set(panels.studio, { autoAlpha: 0, y: 26 });
gsap.set(panels.visit, { autoAlpha: 0, y: 26 });
tabs[active].classList.add('on');

const iconMarkup = (key) => tabs[key].querySelector('svg').outerHTML;

function fly(fromRect, toRect, key, onLand) {
  const size = 22;
  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  flyer.innerHTML = iconMarkup(key);
  flyer.style.left = fromRect.left + fromRect.width / 2 - size / 2 + 'px';
  flyer.style.top = fromRect.top + fromRect.height / 2 - size / 2 + 'px';
  document.body.appendChild(flyer);

  const sx = fromRect.left + fromRect.width / 2;
  const sy = fromRect.top + fromRect.height / 2;
  const dx = toRect.left + toRect.width / 2 - sx;
  const dy = toRect.top + toRect.height / 2 - sy;
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    duration: FLIGHT_TIME,
    delay: FLIGHT_DELAY,
    ease: 'power1.inOut',
    onUpdate() {
      const p = proxy.p;
      const x = dx * p;
      const y = dy * p - Math.sin(p * Math.PI) * ARC_LIFT;
      gsap.set(flyer, { x, y, rotation: p * -10, scale: 1 - p * 0.12 });
    },
    onComplete() {
      gsap.to(flyer, { autoAlpha: 0, duration: 0.16, onComplete: () => flyer.remove() });
      onLand();
    },
  });
}

function go(key) {
  if (key === active || flying) return;
  flying = true;

  const leaving = panels[active];
  const arriving = panels[key];
  gsap.to(leaving, { autoAlpha: 0, y: -18, duration: 0.4, ease: 'power2.in' });
  gsap.fromTo(arriving, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: SWAP_TIME, delay: 0.28, ease: 'power3.out' });
  tabs[active].classList.remove('on');
  tabs[key].classList.add('on');
  active = key;

  const fromRect = tabs[key].querySelector('.ico').getBoundingClientRect();
  const toRect = catchEl.getBoundingClientRect();
  fly(fromRect, toRect, key, () => {
    slotIcon.innerHTML = iconMarkup(key);
    gsap.fromTo(ring, { scale: 0.5, autoAlpha: 0.9 }, { scale: 1.18, autoAlpha: 1, duration: 0.28, ease: 'power2.out' });
    gsap.to(ring, { scale: 1, autoAlpha: 0, duration: 0.5, delay: 0.3 });
    gsap.to(slotIcon, { scale: 1.2, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out' });
    flying = false;
  });
}

Object.entries(tabs).forEach(([key, tab]) => {
  tab.addEventListener('click', () => go(key));
});

// The header slot flies its icon back to the tab it came from.
catchEl.addEventListener('click', () => {
  if (flying) return;
  flying = true;
  const fromRect = slotIcon.getBoundingClientRect();
  const toRect = tabs[active].querySelector('.ico').getBoundingClientRect();
  fly(fromRect, toRect, active, () => {
    gsap.fromTo(slotIcon, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.3, ease: 'power3.out' });
    flying = false;
  });
});
