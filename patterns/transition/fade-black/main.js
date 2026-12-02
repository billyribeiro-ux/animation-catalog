/**
 * Fade through black: the current view sinks into black while drifting slightly toward the
 * camera, a chapter card holds on the black for a beat, then the black lifts off the next
 * view as it settles back to full size.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FADE_OUT = 0.45; // seconds for the current view to sink into black
const HOLD = 0.5; // seconds the black screen is held before it starts to lift
const FADE_IN = 0.5; // seconds for the next view to surface from black
const DRIFT = 1.05; // scale the content reaches while it fades, so the fade has direction
const TITLE_LEAD = 0.26; // seconds after the fade begins that the chapter card appears
const TEXT_DURATION = 0.85; // seconds for one incoming title line to arrive
const STAGGER = 0.09; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const veil = document.querySelector('.veil');
const intertitle = veil.querySelector('.intertitle');
const card = { part: veil.querySelector('[data-part]'), name: veil.querySelector('[data-name]') };

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  split: null,
  rest: [...view.querySelectorAll('.kicker, .text, .trigger')],
}));

let current = 0;
let busy = false;

const setCurrent = (index) => {
  current = index;
  parts.forEach((part, i) => {
    part.view.toggleAttribute('inert', i !== index);
    part.view.setAttribute('aria-hidden', String(i !== index));
  });
};

const hideText = (part) => {
  gsap.set(part.split.lines, { yPercent: 115 });
  gsap.set(part.rest, { autoAlpha: 0, y: 22 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

const crossfade = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(out.inner, { scale: 1 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.inner, { scale: 1 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    busy = false;
    return;
  }

  const lift = FADE_OUT + HOLD; // the moment the black starts to lift

  // Starting positions. The next view already waits underneath the black, slightly enlarged.
  gsap.set(intertitle, { autoAlpha: 0, y: 16 });
  card.part.textContent = inn.view.dataset.part;
  card.name.textContent = inn.view.dataset.name;
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(out.inner, { scale: 1 });
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
  gsap.set(inn.inner, { scale: DRIFT });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      gsap.set(veil, { autoAlpha: 0 });
      busy = false;
    },
  });

  timeline
    .to(veil, { autoAlpha: 1, duration: FADE_OUT, ease: 'power2.in' }, 0)
    .to(out.inner, { scale: DRIFT, duration: FADE_OUT, ease: 'power2.in' }, 0)
    .to(intertitle, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, TITLE_LEAD)
    // Swapped while the black is fully opaque, so the change itself is never seen.
    .set(out.view, { autoAlpha: 0 }, lift - 0.02)
    .to(intertitle, { autoAlpha: 0, y: -12, duration: 0.22, ease: 'power2.in' }, lift)
    .to(veil, { autoAlpha: 0, duration: FADE_IN, ease: 'power2.out' }, lift)
    .to(inn.inner, { scale: 1, duration: FADE_IN * 1.9, ease: 'power3.out' }, lift);

  enterText(inn, timeline, lift + 0.04);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => crossfade(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => crossfade(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  gsap.set(parts[1].inner, { scale: DRIFT });
  hideText(first);
  setCurrent(0);

  // The page opens by lifting the same black off the first view.
  const intro = gsap.timeline();
  intro.to(veil, { autoAlpha: 0, duration: 1.1, ease: 'power2.out' }, 0.1);
  enterText(first, intro, 0.32);
});
