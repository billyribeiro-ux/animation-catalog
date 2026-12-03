/**
 * Spotlight dot expand corner: a glowing circular clip-path mask originates at the center
 * of the bottom-right corner trigger and expands smoothly until the incoming view fills the
 * entire viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the spotlight circle to sweep across the viewport
const START_RADIUS = 44; // initial mask radius matching the circular corner button (px)
const EASE = 'power2.inOut'; // expansion curve keeping the circular sweep clear mid-flight
const HALO_PEAK = 0.95; // peak opacity of the glowing perimeter ring
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const halo = document.querySelector('[data-halo]');
const topbar = document.querySelector('[data-topbar]');
const editionLabel = document.querySelector('[data-edition-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const triggerIcon = trigger.querySelector('.trigger__icon');

const META = [
  { light: false, bg: '#0b0e16', edition: 'Dial 01 / 02 · Night Phase', label: 'Day', icon: '☀' },
  { light: true, bg: '#f6f0e4', edition: 'Dial 02 / 02 · Day Phase', label: 'Night', icon: '☾' },
];

let active = 0;
let busy = false;

function getOrigin() {
  const rect = trigger.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function getMaxRadius(x, y) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(vw - x, y),
    Math.hypot(x, vh - y),
    Math.hypot(vw - x, vh - y),
  ) + 28;
}

function expandSpotlight() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const { x, y } = getOrigin();
  const maxR = getMaxRadius(x, y);
  const incoming = views[to];
  const outgoing = views[from];
  const state = { r: START_RADIUS, p: 0 };

  incoming.classList.add('is-incoming');
  incoming.style.clipPath = `circle(${START_RADIUS}px at ${x}px ${y}px)`;

  halo.classList.toggle('is-cool', !META[to].light);
  halo.style.left = `${x}px`;
  halo.style.top = `${y}px`;
  halo.style.width = `${START_RADIUS * 2}px`;
  halo.style.height = `${START_RADIUS * 2}px`;
  gsap.set(halo, { opacity: HALO_PEAK });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-base');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-base');
      incoming.style.clipPath = '';
      document.documentElement.style.background = META[to].bg;
      document.body.style.background = META[to].bg;
      gsap.set(halo, { opacity: 0 });
      active = to;
      busy = false;
    },
  });

  tl.to(state, {
    r: maxR,
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const r = state.r;
      incoming.style.clipPath = `circle(${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
      halo.style.width = `${(r * 2).toFixed(1)}px`;
      halo.style.height = `${(r * 2).toFixed(1)}px`;
      const fade = state.p > 0.78 ? Math.max(0, 1 - (state.p - 0.78) / 0.22) : 1;
      halo.style.opacity = String((HALO_PEAK * fade).toFixed(3));
    },
  }, 0);

  tl.call(() => {
    topbar.classList.toggle('is-light', META[to].light);
    trigger.classList.toggle('is-light', META[to].light);
    editionLabel.textContent = META[to].edition;
    triggerLabel.textContent = META[to].label;
    triggerIcon.textContent = META[to].icon;
  }, [], DURATION * 0.62);
}

trigger.addEventListener('click', expandSpotlight);
