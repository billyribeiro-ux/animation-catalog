/**
 * Title morph: both page titles are split into letters. A letter that appears in both titles
 * hops across to its slot in the next title; letters unique to the outgoing title drop away and
 * the new letters drop into place. The page colour and the rest of the content change over
 * underneath while the letters are in the air.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MOVE = 1.4; // seconds a shared letter takes to hop to its slot in the next title
const HOP = 46; // px a shared letter lifts at the top of its arc
const MORPH_STAGGER = 0.05; // seconds between shared letters
const DROP = 0.7; // seconds for a retired letter to fall away or a new letter to land
const DROP_DELAY = 0.3; // seconds before the retired letters start falling
const DROP_DISTANCE = 120; // px a retired or arriving letter travels
const SPIN = 14; // degrees a retired or arriving letter turns on the way
const BACKGROUND_FADE = 0.3; // seconds for the page and letter colours to change over, done early so letters never sit on a half-changed ground
const ENTER_AT = 0.55; // seconds after the click that the rest of the page starts arriving
const COLOR_AT = 0.05; // seconds after the click that the colours change over
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  bg: view.querySelector('.bg'),
  title: view.querySelector('.title'),
  content: [...view.querySelectorAll('.kicker, .text, .facts, .media, .trigger')],
  split: null,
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

const morph = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  const from = out.split.chars;
  const target = inn.split.chars;

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.bg, { opacity: 1 });
    gsap.set(inn.title, { color: '' });
    gsap.set(target, { x: 0, y: 0, rotation: 0, autoAlpha: 1 });
    gsap.set(inn.content, { autoAlpha: 1, y: 0 });
    busy = false;
    return;
  }

  // Every letter starts from a clean state, whatever happened on an earlier run.
  gsap.set(from, { x: 0, y: 0, rotation: 0, autoAlpha: 1, color: '' });
  gsap.set(target, { x: 0, y: 0, rotation: 0, autoAlpha: 1, color: '' });
  gsap.set(out.content, { autoAlpha: 1, y: 0 });

  // Pair up letters that both titles share, taking them in order.
  const taken = new Set();
  const pairs = [];
  target.forEach((letter) => {
    const index = from.findIndex((char, i) => !taken.has(i) && char.textContent === letter.textContent);
    if (index >= 0) {
      taken.add(index);
      pairs.push({ from: from[index], to: letter });
    }
  });
  const leaving = from.filter((_, i) => !taken.has(i));
  const arriving = target.filter((char) => !pairs.some((pair) => pair.to === char));

  // Measure both titles where they are laid out; the hidden view is only visibility:hidden.
  const flights = pairs.map((pair) => {
    const a = pair.from.getBoundingClientRect();
    const b = pair.to.getBoundingClientRect();
    return {
      ...pair,
      dx: b.left + b.width / 2 - (a.left + a.width / 2),
      dy: b.top + b.height / 2 - (a.top + a.height / 2),
    };
  });
  const inkColor = getComputedStyle(inn.title).color;
  const bar = document.querySelector('.bar');

  gsap.set(bar, { color: '' });

  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(inn.bg, { opacity: 0 });
  gsap.set(pairs.map((pair) => pair.to), { autoAlpha: 0 });
  arriving.forEach((char, i) => gsap.set(char, { autoAlpha: 0, y: -DROP_DISTANCE, rotation: i % 2 ? SPIN : -SPIN }));
  gsap.set(inn.content, { autoAlpha: 0, y: 30 });

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      gsap.set(from, { clearProps: 'transform,opacity,visibility,color' });
      busy = false;
    },
  });

  // Shared letters travel in an arc and hand over to the real letter of the next title as they land.
  flights.forEach((flight, i) => {
    const at = i * MORPH_STAGGER;
    timeline
      .to(flight.from, { x: flight.dx, duration: MOVE, ease: 'power2.inOut' }, at)
      .to(flight.from, { y: -HOP, duration: MOVE * 0.45, ease: 'power2.out' }, at)
      .to(flight.from, { y: flight.dy, duration: MOVE * 0.55, ease: 'power2.in' }, at + MOVE * 0.45)
      .to(flight.from, { color: inkColor, duration: BACKGROUND_FADE, ease: 'power2.inOut' }, COLOR_AT)
      .to(flight.from, { autoAlpha: 0, duration: MOVE * 0.14, ease: 'none' }, at + MOVE * 0.86)
      .to(flight.to, { autoAlpha: 1, duration: MOVE * 0.14, ease: 'none' }, at + MOVE * 0.86);
  });

  timeline
    .to(inn.bg, { opacity: 1, duration: BACKGROUND_FADE, ease: 'power2.inOut' }, COLOR_AT)
    // The header sits above both views, so it changes colour with the page underneath it.
    .to(bar, { color: getComputedStyle(inn.view).color, duration: BACKGROUND_FADE, ease: 'power2.inOut' }, COLOR_AT)
    .to(leaving, { color: inkColor, duration: BACKGROUND_FADE, ease: 'power2.inOut' }, COLOR_AT)
    .to(leaving, { y: DROP_DISTANCE, rotation: (i) => (i % 2 ? SPIN : -SPIN), autoAlpha: 0, duration: DROP, ease: 'power2.in', stagger: 0.05 }, DROP_DELAY)
    .to(arriving, { y: 0, rotation: 0, autoAlpha: 1, duration: DROP, ease: 'power3.out', stagger: 0.06 }, DROP_DELAY + 0.2)
    .to(out.content, { autoAlpha: 0, y: -24, duration: 0.4, ease: 'power2.in' }, 0)
    .to(inn.content, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, ENTER_AT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => morph(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => morph(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    part.split = SplitText.create(part.title, { type: 'chars' });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);

  const intro = gsap.timeline();
  intro.fromTo(
    first.split.chars,
    { y: -DROP_DISTANCE, rotation: -6, autoAlpha: 0 },
    { y: 0, rotation: 0, autoAlpha: 1, duration: 1.1, ease: 'power3.out', stagger: 0.045 },
  );
  intro.fromTo(first.content, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06 }, 0.45);
});
