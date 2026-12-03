/**
 * Shared-element route hero. One figure element is the hero of both routes: on the index
 * it fills a feature slot, on the project page it is the full-width case header. Navigating
 * captures its box with the Flip plugin, swaps the routes and moves the same figure into
 * the other slot, and Flip flies it from the old box to the new one while the surrounding
 * copy crossfades. Clicking the hero or its button goes in; the back link reverses it.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 2.0; // seconds the hero takes to travel between its slots
const FLIP_EASE = 'power3.inOut';
const COPY_IN_DELAY = 0.5; // seconds after the flip starts before copy staggers in
const COPY_IN_DURATION = 0.7; // seconds for one copy block to arrive
const COPY_STAGGER = 0.09; // seconds between copy blocks
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero-media');
const routes = {
  work: document.querySelector('[data-route="work"]'),
  detail: document.querySelector('[data-route="detail"]'),
};
let current = 'work';
let flight = null;

// Move the hero into the route's slot, show that route and stagger its copy in.
function show(name, animate) {
  Object.entries(routes).forEach(([key, el]) => el.classList.toggle('active', key === name));
  document.querySelector(`[data-slot="${name}"]`).appendChild(hero);
  const items = routes[name].querySelectorAll('[data-in]');
  gsap.fromTo(
    items,
    { autoAlpha: 0, y: 26 },
    {
      autoAlpha: 1,
      y: 0,
      duration: COPY_IN_DURATION,
      stagger: COPY_STAGGER,
      delay: animate ? COPY_IN_DELAY : 0,
      ease: 'power3.out',
    }
  );
}

function navigate(name) {
  if (name === current || (flight && flight.isActive())) return;
  current = name;
  const state = Flip.getState(hero);
  show(name, true);
  flight = Flip.from(state, {
    duration: FLIP_DURATION,
    ease: FLIP_EASE,
    scale: true,
    absolute: true,
  });
}

// The hero itself is the obvious trigger on the index; the button and back link are peers.
hero.addEventListener('click', () => navigate('detail'));
document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', () => navigate(el.dataset.go));
});
