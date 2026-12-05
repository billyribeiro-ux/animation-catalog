/**
 * Split reveal. A seam draws across the centre line, then the current view splits along it:
 * the top half leaves through the top edge and the bottom half through the bottom, each
 * carrying the shadow of its cut edge. The next view is already behind them, a little
 * enlarged and dimmed, and comes forward to rest as it is uncovered. Its content settles
 * upward as it does, so the reveal has depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEAM = 0.3; // seconds the seam takes to run across the centre line
const PART = 0.78; // seconds for each half to leave
const LEAD = 0.12; // seconds by which the top half leads the bottom one
const EASE = 'power3.inOut';
const PUSHED = 1.12; // scale of the next view while it waits behind
const DIM = 0.55; // opacity of the veil over the next view while it waits
const SLIDE = 46; // pixels the next view's content settles by as it comes forward
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));
const seam = document.querySelector('.seam');

let current = 'intro';
let moving = false;

function goTo(name) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];

  // The next view waits behind, enlarged and dimmed. The seam is its colour showing through.
  to.hidden = false;
  gsap.set(to, { zIndex: 1, scale: PUSHED });
  gsap.set(to.querySelector('.veil'), { opacity: DIM });
  gsap.set(seam, { autoAlpha: 1, scaleX: 0, background: getComputedStyle(to).backgroundColor });

  // Cut the current view in two: the original becomes the top half, a copy the bottom half.
  const top = document.createElement('div');
  const bottom = document.createElement('div');
  top.className = 'half half--top';
  bottom.className = 'half half--bottom';
  top.style.clipPath = 'inset(0 0 50% 0)';
  bottom.style.clipPath = 'inset(50% 0 0 0)';
  const copy = from.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  stage.append(top, bottom);
  top.append(from);
  bottom.append(copy);

  // The halves start to part while the seam is still running, so one movement leads into the next.
  const duration = reduceMotion ? 0 : PART;
  const start = reduceMotion ? 0 : SEAM * 0.55;
  gsap
    .timeline({
      onComplete() {
        stage.append(from);
        top.remove();
        bottom.remove();
        from.hidden = true;
        moving = false;
      },
    })
    .to(seam, { scaleX: 1, duration: reduceMotion ? 0 : SEAM, ease: 'power3.inOut' }, 0)
    .to(seam, { autoAlpha: 0, duration: 0.25, ease: 'power1.out' }, start + SEAM * 0.1)
    .to(top, { yPercent: -101, duration, ease: EASE }, start)
    .to(bottom, { yPercent: 101, duration, ease: EASE }, start + duration * LEAD)
    .to(to, { scale: 1, duration: duration * 1.25, ease: 'power2.out' }, start)
    .to(to.querySelector('.veil'), { opacity: 0, duration, ease: 'power2.out' }, start)
    // The content keeps settling after the halves have gone, so the reveal still reads late.
    .fromTo(to.querySelectorAll('[data-slide]'), { y: SLIDE }, { y: 0, duration: 0.55, ease: 'power3.out' }, start + duration * 0.55);
  current = name;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) goTo(trigger.dataset.go);
});

// First paint: the opening view settles into place the way an arriving one does.
if (!reduceMotion) {
  document.fonts.ready.then(() =>
    gsap.fromTo(views.intro.querySelectorAll('[data-slide]'), { y: SLIDE }, { y: 0, duration: 1.1, ease: 'power3.out', delay: 0.1 }),
  );
}
