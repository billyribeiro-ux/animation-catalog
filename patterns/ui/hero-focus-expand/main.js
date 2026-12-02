/**
 * Hero focus expand. The search field lives compactly in the header. Focusing it fixes it to
 * the middle of the viewport at hero size; Flip carries the same element from its small box to
 * its large one (its width and height tween, so nothing is stretched) while the text grows, the
 * page behind is dimmed and suggestions stagger in. Blurring carries it back.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.75; // seconds for the field to travel and grow
const EASE = 'power3.inOut';
const SMALL = 15; // text size inside the field while compact, in pixels
const LARGE = 22; // text size inside the field while expanded
const ICON_SMALL = 18; // magnifier size while compact
const ICON_LARGE = 26; // magnifier size while expanded
const RESULTS_DELAY = 0.3; // seconds after focusing before the first suggestion moves
const RESULTS_STAGGER = 0.06; // seconds between suggestions
const DIM = 0.2; // opacity the header's own links drop to while searching
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const root = document.documentElement;
const search = document.querySelector('[data-search]');
const input = search.querySelector('input');
const icon = search.querySelector('svg');
const backdrop = document.querySelector('[data-backdrop]');
const results = document.querySelector('[data-results]');
const chrome = gsap.utils.toArray('.brand, .top nav');
const rows = gsap.utils.toArray('.result, .chips');

let isOpen = false;

function travel(state, from, to) {
  // One element, two layouts: Flip tweens its real box, so the text inside never scales.
  Flip.from(state, { duration: seconds(DURATION), ease: EASE, scale: false });
  gsap.fromTo(input, { fontSize: from.text }, { fontSize: to.text, duration: seconds(DURATION), ease: EASE });
  gsap.fromTo(icon, { width: from.icon, height: from.icon }, { width: to.icon, height: to.icon, duration: seconds(DURATION), ease: EASE });
}

const COMPACT = { text: SMALL, icon: ICON_SMALL };
const EXPANDED = { text: LARGE, icon: ICON_LARGE };

function open() {
  if (isOpen) return;
  isOpen = true;
  const state = Flip.getState(search);
  root.classList.add('is-searching');
  travel(state, COMPACT, EXPANDED);
  gsap.to(chrome, { autoAlpha: DIM, duration: seconds(0.4) });
  gsap.to(backdrop, { autoAlpha: 1, duration: seconds(0.45), ease: 'power2.out' });
  gsap.fromTo(
    rows,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: seconds(0.5), ease: 'power3.out', stagger: seconds(RESULTS_STAGGER), delay: seconds(RESULTS_DELAY) },
  );
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  const state = Flip.getState(search);
  root.classList.remove('is-searching');
  travel(state, EXPANDED, COMPACT);
  gsap.to(chrome, { autoAlpha: 1, duration: seconds(0.35) });
  gsap.to(backdrop, { autoAlpha: 0, duration: seconds(0.35) });
  gsap.to(rows, { autoAlpha: 0, y: 8, duration: seconds(0.22), stagger: seconds(0.02) });
}

// Focus is the trigger: pointer or keyboard, it makes no difference.
search.addEventListener('focusin', open);
search.addEventListener('focusout', (event) => {
  // Leaving the field for a suggestion keeps the sheet open; anything else closes it.
  if (!results.contains(event.relatedTarget)) close();
});
results.addEventListener('focusin', open);
results.querySelectorAll('a').forEach((link) => link.addEventListener('click', (event) => event.preventDefault()));
backdrop.addEventListener('click', () => input.blur());
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') input.blur();
  if (event.key === '/' && !isOpen && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    input.focus();
  }
});
