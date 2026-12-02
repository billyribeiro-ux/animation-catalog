/**
 * Image trail: every SPACING px the pointer travels across the hero, a picture pops up at that
 * spot, drifts a little along the movement and shrinks away. While the pointer rests on the
 * hero an invisible pen keeps wandering around it, so the trail never quite stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 76; // px of travel between two pictures
const LIFE = 1.15; // seconds a picture stays before it shrinks away
const FADE = 0.4; // seconds the shrink-away takes
const POP = 0.5; // seconds a picture takes to pop up to full size
const DRIFT = 34; // px a picture keeps moving in the direction it was dropped in
const MAX = 14; // pictures alive at once; the oldest leaves first
const IDLE_DELAY = 0.18; // seconds the pointer must rest before the ambient trail starts
const AMBIENT_X = 150; // px the ambient path swings left and right of the pointer
const AMBIENT_Y = 70; // px the ambient path swings up and down
const AMBIENT_TURN = 2.1; // radians per second along the ambient path; sets its speed
const SIZES = [
  // picture sizes in px, used in turn: landscape, portrait, square
  [220, 148],
  [152, 200],
  [188, 188],
  [236, 150],
  [160, 212],
];
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const area = document.querySelector('[data-trail-area]');
const layer = area.querySelector('.trail');
const sources = [...document.querySelectorAll('[data-trail-images] img')].map((image) => image.src);

if (finePointer && !reducedMotion && sources.length) {
  const live = [];
  let next = 0;

  const drop = (entry) => {
    entry.timeline.kill();
    entry.image.remove();
    const index = live.indexOf(entry);
    if (index >= 0) live.splice(index, 1);
  };

  const spawn = (x, y, dx, dy) => {
    if (live.length >= MAX) drop(live[0]);
    const [width, height] = SIZES[next % SIZES.length];
    const image = document.createElement('img');
    image.src = sources[next % sources.length];
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    image.style.setProperty('--w', `${width}px`);
    image.style.setProperty('--h', `${height}px`);
    layer.append(image);
    const reach = Math.hypot(dx, dy) || 1;
    const entry = { image, timeline: gsap.timeline({ onComplete: () => drop(entry) }) };
    entry.timeline
      .set(image, { x, y, xPercent: -50, yPercent: -50, scale: 0.35, rotation: gsap.utils.random(-9, 9), autoAlpha: 1 })
      .to(image, { scale: 1, duration: POP, ease: 'back.out(1.8)' }, 0)
      .to(image, { x: x + (dx / reach) * DRIFT, y: y + (dy / reach) * DRIFT, duration: LIFE, ease: 'power2.out' }, 0)
      .to(image, { scale: 0.25, autoAlpha: 0, duration: FADE, ease: 'power2.in' }, LIFE - FADE);
    live.push(entry);
    next += 1;
  };

  // The pen is what draws the trail: the pointer itself while it moves, the ambient path while
  // it rests. A picture is dropped each time the pen has travelled SPACING px.
  const pen = { x: 0, y: 0 };
  let previous = null;
  let travelled = 0;
  let box = layer.getBoundingClientRect();
  let hovered = false;
  let movedAt = -Infinity;
  let rest = null;

  const advance = (x, y, dx, dy) => {
    pen.x = x;
    pen.y = y;
    travelled += Math.hypot(dx, dy);
    if (travelled < SPACING) return;
    travelled %= SPACING;
    spawn(x, y, dx, dy);
  };

  area.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    box = layer.getBoundingClientRect();
  });

  area.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      // Coming back from a rest: start clean under the pointer instead of leaping to it.
      if (!previous || rest) {
        pen.x = x;
        pen.y = y;
        previous = { x, y };
        travelled = 0;
      } else {
        advance(x, y, x - pen.x, y - pen.y);
        previous = { x, y };
      }
      rest = null;
      movedAt = gsap.ticker.time;
    },
    { passive: true },
  );

  area.addEventListener('pointerleave', () => {
    hovered = false;
    previous = null;
    rest = null;
  });

  window.addEventListener('resize', () => {
    box = layer.getBoundingClientRect();
  });

  // Ambient trail: once the pointer has rested for a moment, the pen sets off from where it
  // stopped and traces a slow figure that swings both sides of it.
  gsap.ticker.add((time) => {
    if (!hovered || time - movedAt < IDLE_DELAY) return;
    if (!rest) {
      rest = { x: pen.x, y: pen.y, at: time };
      previous = null;
      travelled = 0;
    }
    const along = time - rest.at;
    const x = rest.x + Math.sin(along * AMBIENT_TURN) * AMBIENT_X;
    const y = rest.y + Math.sin(along * AMBIENT_TURN * 2.6) * AMBIENT_Y;
    if (previous) advance(x, y, x - pen.x, y - pen.y);
    pen.x = x;
    pen.y = y;
    previous = { x, y };
  });
}
