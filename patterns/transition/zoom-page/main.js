/**
 * Zoom page: the current page grows past the camera and dissolves while the next page, waiting
 * underneath at a smaller size, expands to fill the viewport. The zoom is anchored to the point
 * that was clicked, so the page appears to open from the control itself.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_OUT = 1.0; // seconds the outgoing page takes to zoom past the camera
const ZOOM_IN = 1.3; // seconds the incoming page takes to grow to full size
const IN_DELAY = 0.16; // seconds before the incoming page starts growing
const FROM_SCALE = 0.84; // size the incoming page starts at
const TO_SCALE = 2.8; // size the outgoing page reaches before it is gone
const FADE_AT = 0.55; // share of the zoom-out after which the outgoing page starts to fade
const IMAGE_SCALE = 1.16; // size the incoming picture starts at inside its window
const ENTER_TEXT = 0.78; // seconds after the click that the incoming text starts rising
const TEXT_DURATION = 0.85; // seconds for one incoming title line to arrive
const STAGGER = 0.1; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  image: view.querySelector('.window img'),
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

const zoom = (to, origin) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.inner, { scale: 1, opacity: 1 });
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.inner, { scale: 1, opacity: 1 });
    gsap.set(inn.image, { scale: 1 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    busy = false;
    return;
  }

  // Starting positions: the outgoing page sits on top, anchored where it was clicked; the
  // incoming page waits beneath it, smaller and transparent.
  gsap.set(out.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(out.inner, { scale: 1, opacity: 1, transformOrigin: origin });
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.inner, { scale: FROM_SCALE, opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(inn.image, { scale: IMAGE_SCALE });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      gsap.set(out.inner, { transformOrigin: '50% 50%' });
      gsap.set(inn.view, { zIndex: 0 });
      busy = false;
    },
  });

  timeline
    // Outgoing: it swells for a while at full strength, then races outward and dissolves.
    .to(out.inner, { scale: 1 + (TO_SCALE - 1) * FADE_AT, duration: ZOOM_OUT * FADE_AT, ease: 'power2.in' }, 0)
    .to(out.inner, { scale: TO_SCALE, opacity: 0, duration: ZOOM_OUT * (1 - FADE_AT), ease: 'power2.in' }, ZOOM_OUT * FADE_AT)
    .to(out.inner, { opacity: 0, duration: ZOOM_OUT * (1 - FADE_AT), ease: 'power1.in' }, ZOOM_OUT * FADE_AT)
    // Incoming: it fades up quickly but keeps growing well after the other page is gone.
    .fromTo(inn.inner, { opacity: 0 }, { opacity: 1, duration: 0.36, ease: 'power1.out' }, ZOOM_OUT * 0.5)
    .fromTo(inn.inner, { scale: FROM_SCALE }, { scale: 1, duration: ZOOM_IN, ease: 'power3.out' }, IN_DELAY)
    // The picture lags behind its frame, which adds a second layer of depth to the zoom.
    .fromTo(inn.image, { scale: IMAGE_SCALE }, { scale: 1, duration: ZOOM_IN * 1.3, ease: 'power3.out' }, IN_DELAY);

  enterText(inn, timeline, ENTER_TEXT);
};

parts.forEach((part, index) => {
  // The zoom is anchored to the click, so the control stays put while the page opens around it.
  part.view.querySelector('[data-next]')?.addEventListener('click', (event) => zoom(index + 1, originOf(event)));
  part.view.querySelector('[data-back]')?.addEventListener('click', (event) => zoom(index - 1, originOf(event)));
});

function originOf(event) {
  const x = event.clientX || window.innerWidth / 2;
  const y = event.clientY || window.innerHeight / 2;
  return `${((x / window.innerWidth) * 100).toFixed(1)}% ${((y / window.innerHeight) * 100).toFixed(1)}%`;
}

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);
  hideText(first);

  const intro = gsap.timeline();
  intro.fromTo(first.inner, { scale: 0.94 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0);
  enterText(first, intro, 0.15);
});
