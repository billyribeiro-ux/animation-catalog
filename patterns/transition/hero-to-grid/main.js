/**
 * Hero to grid. One picture is shared by both views: Flip measures it in the hero, the views
 * are swapped underneath, and the grid's copy of it is fitted to the hero's box and travels
 * home while the rest of the grid assembles around it. Going back, it flies out of the grid
 * to become the hero again.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.4; // seconds the picture travels between its hero and its tile
const EASE = 'power3.inOut'; // travel curve; symmetric, so it reads as one move both ways
const LEAVE = 0.4; // seconds for the view being left to fade out
const LAG = 0.22; // seconds before the destination's other content starts arriving
const ARRIVE = 0.8; // seconds for one arriving element to settle
const STAGGER = 0.05; // seconds between arriving elements
const RAISE = 30; // pixels arriving content rises from
const LIFT = 0.4; // opacity of the shadow under the picture while it travels
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));
const picture = (view) => view.querySelector('[data-flip-id]');

let current = 'hero';
let moving = false;

// Content of a view arriving: it rises into place a beat after the swap.
function arrive(view, timeline, at) {
  timeline.fromTo(
    view.querySelectorAll('[data-io]'),
    { y: RAISE, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: ARRIVE, ease: 'power3.out', stagger: STAGGER },
    at,
  );
}

function goTo(name) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];
  const state = Flip.getState(picture(from));

  // Only the travelling copy of the picture is seen. The one left behind is hidden until it
  // is that view's turn to receive the flight.
  gsap.set(picture(from), { autoAlpha: 0 });
  gsap.set(picture(to), { autoAlpha: 1 });

  // The destination sits on top. The view being left only shows its copy fading away.
  to.hidden = false;
  gsap.set(to, { zIndex: 3 });
  gsap.set(from, { zIndex: 2 });

  const timeline = gsap.timeline({
    onComplete() {
      from.hidden = true;
      moving = false;
    },
  });
  timeline
    .to(from.querySelectorAll('[data-io]'), { y: -18, autoAlpha: 0, duration: LEAVE, ease: 'power2.in', stagger: 0.03 }, 0)
    .fromTo(
      picture(to),
      { boxShadow: `0 34px 70px rgba(20, 22, 20, ${LIFT})` },
      { boxShadow: '0 0 0 rgba(20, 22, 20, 0)', duration: FLIGHT, ease: 'power2.in' },
      0,
    )
    .add(Flip.from(state, { targets: picture(to), duration: FLIGHT, ease: EASE }), 0);
  arrive(to, timeline, LAG);
  current = name;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) goTo(trigger.dataset.go);
});

// First paint waits for the fonts, then the hero arrives the way it does after a transition.
if (reduceMotion) gsap.set(views.hero.querySelectorAll('[data-io]'), { clearProps: 'all' });
else document.fonts.ready.then(() => arrive(views.hero, gsap.timeline(), 0.1));
