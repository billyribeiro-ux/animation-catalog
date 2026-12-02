/**
 * Speed dial. One paused timeline holds the expansion: the plus turns into a cross while each
 * action button pops out of the main button, the nearest first, and its label slides in beside
 * it. Closing plays the same timeline backwards, faster.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ACTION = 0.5; // seconds for one action button to pop out
const STAGGER = 0.07; // seconds between action buttons, and between labels
const RISE = 30; // px each button starts below its place, toward the main button
const SHRINK = 0.4; // scale each button starts at
const LABELS_START = 0.26; // seconds after clicking that the first label begins
const LABEL = 0.4; // seconds for one label to slide in
const LABEL_OFFSET = 18; // px each label starts to the right of its place
const TURN = 135; // degrees the plus turns to become a cross
const EASE = 'back.out(2.2)'; // pop-out curve of each button
const CLOSE_SPEED = 1.5; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const fab = document.querySelector('[data-fab]');
const icon = fab.querySelector('svg');
const actions = gsap.utils.toArray('[data-act]');
const labels = gsap.utils.toArray('[data-label]');

// Under reduced motion every move takes no time, so the dial still opens and closes.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let isOpen = false;

const timeline = gsap.timeline({
  paused: true,
  onReverseComplete: () => {
    timeline.timeScale(1);
    fab.setAttribute('aria-expanded', 'false');
    actions.forEach((button) => button.setAttribute('tabindex', '-1'));
  },
});

timeline
  .to(icon, { rotation: TURN, duration: seconds(0.5), ease: 'power3.inOut' }, 0)
  .fromTo(
    fab,
    { scale: 1 },
    { scale: 1.08, duration: seconds(0.18), yoyo: true, repeat: 1, ease: 'power2.inOut' },
    0,
  )
  .fromTo(
    actions,
    { y: RISE, scale: SHRINK, autoAlpha: 0 },
    { y: 0, scale: 1, autoAlpha: 1, duration: seconds(ACTION), ease: EASE, stagger: seconds(STAGGER) },
    seconds(0.06),
  )
  .fromTo(
    labels,
    { x: LABEL_OFFSET, autoAlpha: 0 },
    { x: 0, autoAlpha: 1, duration: seconds(LABEL), ease: 'power3.out', stagger: seconds(STAGGER) },
    seconds(LABELS_START),
  );

// The buttons are out of the tab order until the dial is open.
actions.forEach((button) => button.setAttribute('tabindex', '-1'));

function open() {
  if (isOpen) return;
  isOpen = true;
  fab.setAttribute('aria-expanded', 'true');
  actions.forEach((button) => button.removeAttribute('tabindex'));
  timeline.timeScale(1).play();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  timeline.timeScale(CLOSE_SPEED).reverse();
}

fab.addEventListener('click', () => (isOpen ? close() : open()));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});

// A choice is made: fold the dial back up.
actions.forEach((button) => button.addEventListener('click', close));
