/**
 * Context menu that pops from its pointer corner origin.
 *
 * The menu is anchored at the pointer and its transform-origin is decided by which quadrant
 * the pointer sits in relative to where the menu will land: near the left edge it grows from
 * its top-left corner, near the bottom-right it grows from its bottom-right corner, and it
 * flips inside viewport edges so it never clips. The shell scales out of that corner with a
 * fast expo ease while items cascade in behind it and a footer row arrives last; Escape,
 * an outside click or choosing an item shrinks it back into the same corner. Right-click and
 * plain click both open it, so it works with the mouse and with a single tap.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHELL_DURATION = 0.55; // seconds the shell takes to scale out of its corner
const SHELL_EASE = 'expo.out';
const SHELL_SCALE_FROM = 0.7; // scale the shell pops from
const ITEM_STAGGER = 0.11; // seconds between menu items
const ITEM_DURATION = 0.45; // seconds one item takes to arrive
const CLOSE_DURATION = 0.28; // seconds the collapse back into the corner takes
const EDGE_PAD = 10; // pixels kept between the menu and the viewport edge
// ---------------------------------------------------------------------------------------------

const doc = document.querySelector('[data-doc]');
const ctx = document.querySelector('[data-ctx]');
const items = gsap.utils.toArray('[data-ctx-item]');
const foot = document.querySelector('[data-ctx-foot]');
let tl = null;

function place(x, y) {
  const w = ctx.offsetWidth;
  const h = ctx.offsetHeight;
  let left = x;
  let top = y;
  let ox = 'left';
  let oy = 'top';
  if (x + w + EDGE_PAD > window.innerWidth) {
    left = x - w;
    ox = 'right';
  }
  if (y + h + EDGE_PAD > window.innerHeight) {
    top = y - h;
    oy = 'bottom';
  }
  gsap.set(ctx, {
    left: Math.max(EDGE_PAD, left),
    top: Math.max(EDGE_PAD, top),
    transformOrigin: `${ox} ${oy}`,
  });
}

function openAt(x, y) {
  place(x, y);
  if (tl) tl.kill();
  tl = gsap.timeline();
  tl.fromTo(
    ctx,
    { scale: SHELL_SCALE_FROM, autoAlpha: 0 },
    { scale: 1, autoAlpha: 1, duration: SHELL_DURATION, ease: SHELL_EASE },
    0
  ).fromTo(
    items,
    { autoAlpha: 0, y: 7 },
    { autoAlpha: 1, y: 0, duration: ITEM_DURATION, ease: 'power2.out', stagger: ITEM_STAGGER },
    SHELL_DURATION * 0.45
  ).fromTo(
    foot,
    { autoAlpha: 0 },
    { autoAlpha: 1, duration: 0.4, ease: 'power1.out' },
    SHELL_DURATION * 0.45 + items.length * ITEM_STAGGER + 0.08
  );
}

function close() {
  if (tl) tl.kill();
  tl = gsap.timeline({
    onComplete() {
      gsap.set(ctx, { autoAlpha: 0, scale: 1 });
    },
  });
  tl.to(ctx, { scale: SHELL_SCALE_FROM * 0.9, autoAlpha: 0, duration: CLOSE_DURATION, ease: 'power2.in' }, 0);
}

doc.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  openAt(event.clientX, event.clientY);
});

doc.addEventListener('click', (event) => {
  openAt(event.clientX, event.clientY);
});

items.forEach((item) => {
  item.addEventListener('click', () => close());
});

window.addEventListener('click', (event) => {
  const target = event.target;
  if (!ctx.contains(target) && !doc.contains(target)) close();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});

gsap.set(ctx, { autoAlpha: 0 });
