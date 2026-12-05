/**
 * Shared element flip: the picture and the title exist in both views. Their positions and sizes
 * are recorded before the swap and again after it, and GSAP Flip animates the detail view's
 * copies from where the index left them. The title's font size is tweened along with its box.
 * Everything that is not shared simply changes over around the travelling pieces.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DELAY = 0.35; // seconds of leave before the shared pieces lift off
const FLIP_DURATION = 0.85; // seconds for the shared picture and title to travel
const FLIP_EASE = 'power1.in'; // slow lift-off, decisive landing
const LEAVE_DURATION = 0.4; // seconds for the outgoing view's other content to clear
const ENTER_DELAY = 0.5; // seconds before the incoming view's other content starts arriving
const ENTER_STAGGER = 0.04; // seconds between incoming blocks
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const views = [...document.querySelectorAll('[data-view]')];
const parts = views.map((view) => ({
  view,
  shared: [...view.querySelectorAll('[data-flip-id]')],
  title: view.querySelector('.title'),
  fading: [...view.querySelectorAll('[data-fade]')],
}));

let current = 0;
let busy = false;

const goTo = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  current = to;
  views.forEach((view, i) => {
    view.toggleAttribute('inert', i !== to);
    view.setAttribute('aria-hidden', String(i !== to));
  });

  if (reduced) {
    out.view.hidden = true;
    inn.view.hidden = false;
    busy = false;
    return;
  }

  // The incoming view is laid out but still hidden, so both copies can be measured.
  gsap.set(inn.title, { autoAlpha: 1, y: 0 });
  gsap.set(inn.view, { zIndex: 2 });
  gsap.set(out.view, { zIndex: 1 });
  const state = Flip.getState(parts.flatMap((part) => part.shared), { props: 'fontSize' });

  inn.view.hidden = false;
  Flip.from(state, {
    duration: FLIP_DURATION,
    delay: FLIP_DELAY,
    ease: FLIP_EASE,
    absolute: true,
    props: 'fontSize',
    onComplete() {
      out.view.hidden = true;
      gsap.set(inn.view, { zIndex: 0 });
      busy = false;
    },
  });

  // Content that is not shared leaves early and arrives once the shared pieces are on their way.
  gsap.to([out.title, ...out.fading], { autoAlpha: 0, y: -18, duration: LEAVE_DURATION, ease: 'power2.in' });
  gsap.fromTo(
    inn.fading,
    { autoAlpha: 0, y: 26 },
    { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: ENTER_STAGGER, delay: ENTER_DELAY },
  );
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => goTo(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => goTo(index - 1));
});

// The index opens with its blocks settling into place.
gsap.fromTo(
  parts[0].fading,
  { autoAlpha: 0, y: 22 },
  { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: 0.15 },
);
gsap.fromTo(parts[0].shared, { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'power2.out', delay: 0.05 });
