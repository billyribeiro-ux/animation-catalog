/**
 * Zoom blur through. On a click the current view rushes toward the point that was clicked,
 * growing, softening and dissolving as it passes the camera. The next view is already behind
 * it, small and out of focus, and swells into focus around the same point until it is sharp
 * and fills the screen.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = 0.75; // seconds for the current view to rush past the camera
const PUSH = 2.4; // scale of the current view as it passes
const OUT_BLUR = 28; // pixels of blur on the current view as it passes
const IN_AT = 0.5; // seconds after the click that the next view starts to swell
const IN = 1.2; // seconds for the next view to swell into focus
const PULL = 0.55; // scale at which the next view starts
const IN_BLUR = 24; // pixels of blur on the next view when it starts
const FADE = 0.18; // seconds over which each view fades in or out
const EASE_OUT = 'power2.in';
const EASE_IN = 'power3.out';
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));

let current = 'night';
let moving = false;

function goTo(name, origin) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];
  const out = reduceMotion ? 0 : OUT;
  const at = reduceMotion ? 0 : IN_AT;
  const inside = reduceMotion ? 0 : IN;

  to.hidden = false;
  gsap.set([from, to], { transformOrigin: origin });
  gsap.set(to, { zIndex: 3, autoAlpha: 0 });
  gsap.set(from, { zIndex: 2 });

  gsap
    .timeline({
      onComplete() {
        from.hidden = true;
        moving = false;
      },
    })
    // Out: toward the camera, softening, then gone.
    .to(from, { scale: PUSH, filter: `blur(${OUT_BLUR}px)`, duration: out, ease: EASE_OUT }, 0)
    .to(from, { autoAlpha: 0, duration: FADE, ease: 'power1.in' }, Math.max(0, out - FADE))
    // In: from small and soft to full and sharp.
    .fromTo(to, { scale: PULL, filter: `blur(${IN_BLUR}px)` }, { scale: 1, filter: 'blur(0px)', duration: inside, ease: EASE_IN }, at)
    .to(to, { autoAlpha: 1, duration: FADE, ease: 'power1.out' }, at);
  current = name;
}

// The zoom is anchored where the pointer clicked.
stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (!trigger) return;
  const box = trigger.getBoundingClientRect();
  goTo(trigger.dataset.go, `${box.left + box.width / 2}px ${box.top + box.height / 2}px`);
});
