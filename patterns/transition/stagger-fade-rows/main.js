/**
 * Stagger fade rows. Every line of a view is a row: the heading, the list items and the
 * action at the foot. On a change of view the rows lift away one after another, and the rows
 * of the next view rise in from below in the same order, so the page is rebuilt top to bottom.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = 0.5; // seconds for one row to leave
const OUT_STAGGER = 0.05; // seconds between rows leaving
const OUT_RISE = 22; // pixels a leaving row drifts up as it fades
const OUT_EASE = 'power2.out'; // an out ease empties each row before its replacement shows
const IN_AT = 0.3; // seconds after the click that the first new row starts arriving
const IN = 0.8; // seconds for one row to arrive
const IN_STAGGER = 0.06; // seconds between rows arriving
const IN_RISE = 36; // pixels an arriving row rises from
const IN_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));
const rows = (view) => view.querySelectorAll('[data-row]');

let current = 'selected';
let moving = false;

// Rows of a view arriving, top to bottom.
function show(view, timeline, at) {
  timeline.fromTo(
    rows(view),
    { y: IN_RISE, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: IN, ease: IN_EASE, stagger: IN_STAGGER },
    at,
  );
}

function goTo(name) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];

  // The destination sits on top; the view being left empties out underneath it.
  to.hidden = false;
  gsap.set(to, { zIndex: 3 });
  gsap.set(from, { zIndex: 2 });

  const timeline = gsap.timeline({
    onComplete() {
      from.hidden = true;
      moving = false;
    },
  });
  timeline.to(rows(from), { y: -OUT_RISE, autoAlpha: 0, duration: OUT, ease: OUT_EASE, stagger: OUT_STAGGER }, 0);
  show(to, timeline, IN_AT);
  current = name;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) goTo(trigger.dataset.go);
});

// First paint waits for the fonts, then the rows arrive the way they do after a transition.
if (reduceMotion) gsap.set(views.selected.querySelectorAll('[data-row]'), { clearProps: 'all' });
else document.fonts.ready.then(() => show(views.selected, gsap.timeline(), 0.1));
