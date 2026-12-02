/**
 * Share popover. The menu pops out of the Share button: the panel grows from the caret under
 * the button, and its options begin stacked on that same point, then fan out into the list,
 * nearest first, with a soft overshoot. Choosing an option, pressing Escape or clicking away
 * folds them back into the button, farthest first.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 0.3; // seconds for the panel to pop out
const OPEN_EASE = 'power4.out';
const ITEM = 0.32; // seconds for one option to fly into place
const ITEM_EASE = 'back.out(1.7)';
const STAGGER = 0.022; // seconds between options
const STACK_SCALE = 0.4; // scale of the options while they are stacked on the button
const EXIT = 0.24; // seconds for the menu to fold back
const EXIT_EASE = 'power3.in';
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-share]');
const menu = document.querySelector('[data-menu]');
const items = gsap.utils.toArray('.menu__item');
const trim = [menu.querySelector('.menu__title'), menu.querySelector('.menu__rule')];
let open = false;
let run = null; // the timeline in flight; the next action replaces it

function show() {
  open = true;
  button.setAttribute('aria-expanded', 'true');
  run?.kill();
  // Rest the layout before measuring where each option belongs.
  gsap.set([menu, ...items, ...trim], { clearProps: 'transform,opacity,scale' });
  const caret = menu.getBoundingClientRect().top - 7;
  items.forEach((item) => (item.offset = item.getBoundingClientRect().top + item.offsetHeight / 2 - caret));

  run = gsap.timeline();
  run
    .fromTo(menu, { autoAlpha: 0, scaleX: 0.5, scaleY: 0.08 }, { autoAlpha: 1, scaleX: 1, scaleY: 1, duration: OPEN, ease: OPEN_EASE }, 0)
    .fromTo(trim, { opacity: 0 }, { opacity: 1, duration: 0.22 }, 0.05);
  items.forEach((item, index) => {
    run.fromTo(item, { y: -item.offset, scale: STACK_SCALE, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: ITEM, ease: ITEM_EASE }, index * STAGGER);
  });
}

function hide() {
  open = false;
  button.setAttribute('aria-expanded', 'false');
  run?.kill();
  run = gsap.timeline();
  items
    .map((item, index) => ({ item, at: (items.length - 1 - index) * STAGGER * 0.7 }))
    .forEach(({ item, at }) => run.to(item, { y: -item.offset, scale: STACK_SCALE, opacity: 0, duration: EXIT, ease: EXIT_EASE }, at));
  run.to(trim, { opacity: 0, duration: 0.15 }, 0).to(menu, { autoAlpha: 0, scaleX: 0.5, scaleY: 0.08, duration: EXIT, ease: EXIT_EASE }, 0.08);
}

button.addEventListener('click', () => (open ? hide() : show()));

items.forEach((item) =>
  item.addEventListener('click', () => {
    if (item.dataset.item === 'link') {
      try {
        navigator.clipboard?.writeText(window.location.href)?.catch(() => {});
      } catch {}
    }
    hide();
  }),
);

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && open) hide();
});
document.addEventListener('pointerdown', (event) => {
  if (open && !menu.contains(event.target) && !button.contains(event.target)) hide();
});
