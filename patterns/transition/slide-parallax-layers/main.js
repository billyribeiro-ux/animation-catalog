/**
 * Slide parallax layers. A view is three layers that share one direction but not one speed:
 * a flat panel, the picture and the type. On a click the type clears first, the pictures
 * cross at their own pace ahead of the panels, and the panels sweep for the whole move, so
 * each layer is seen to travel over the others before everything arrives together.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.3; // seconds for a panel to cross the viewport
const EASE_PANEL = 'power3.inOut';
const PIC = 0.95; // seconds for a picture to cross
const PIC_AT = 0.35; // seconds after the click that the incoming picture starts
const EASE_PIC = 'power2.inOut';
const TEXT = 0.55; // seconds for the leaving type to clear
const LEAVE_EASE = 'power2.in';
const TEXT_IN = 0.8; // seconds for the arriving type to settle
const TEXT_AT = 0.75; // seconds after the click that the incoming type starts
const EASE_TEXT = 'power3.out';
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));
const layer = (view, name) => view.querySelector(`[data-layer="${name}"]`);

// Every layer leaves toward the left and arrives from the right, a full viewport away. What
// differs is how long each one takes, and when it starts.
const LEAVE = {
  panel: { x: () => -window.innerWidth, duration: SWEEP, ease: EASE_PANEL },
  pic: { x: () => -window.innerWidth, duration: PIC, ease: EASE_PIC },
  text: { x: () => -window.innerWidth, duration: TEXT, ease: LEAVE_EASE },
};
const ENTER = {
  panel: { duration: SWEEP, at: 0, ease: EASE_PANEL },
  pic: { duration: PIC, at: PIC_AT, ease: EASE_PIC },
  text: { duration: TEXT_IN, at: TEXT_AT, ease: EASE_TEXT },
};

let current = 'festival';
let moving = false;

function goTo(name) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];

  // The destination sits on top, so its layers pass over the ones still leaving.
  to.hidden = false;
  gsap.set(to, { zIndex: 3 });
  gsap.set(from, { zIndex: 2 });

  const scale = reduceMotion ? 0 : 1;
  const timeline = gsap.timeline({
    onComplete() {
      from.hidden = true;
      moving = false;
    },
  });
  for (const key of Object.keys(LEAVE)) {
    timeline.to(layer(from, key), LEAVE[key], 0);
    timeline.fromTo(layer(to, key), { x: window.innerWidth }, { x: 0, duration: ENTER[key].duration * scale, ease: ENTER[key].ease }, ENTER[key].at * scale);
  }
  current = name;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) goTo(trigger.dataset.go);
});
