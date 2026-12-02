/**
 * Endless drag loop: a strip that wraps with no ends. Draggable moves a detached proxy; a
 * render maps the proxy's position onto every item, wrapping each one back into the visible
 * span, so nothing ever jumps in the tab order. A throw lands snapped on the nearest item.
 * While the pointer rests over the strip it glides and then drifts slowly.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_GLIDE = 180; // px the strip glides when the pointer enters
const GLIDE_TIME = 1.2; // seconds that glide takes
const DRIFT = 46; // px per second the strip keeps drifting while hovered
const SNAP_EASE = 'power3.out'; // landing on the nearest item after a throw or a wheel nudge
const SNAP_TIME = 0.7; // seconds that landing takes
const WHEEL_SETTLE = 0.18; // seconds of quiet after a wheel nudge before it lands
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const viewport = document.querySelector('[data-loop]');
const track = viewport.querySelector('.loop__track');
const real = [...track.children];
// What Draggable throws. It is never in the document; the items are placed from it.
const proxy = document.createElement('div');

// The tiles lean a little, each its own way. Clones made later inherit the inline transform.
track.querySelectorAll('.tile').forEach((tile, index) => gsap.set(tile, { rotation: [-3, 2.5, -2, 3][index % 4] }));

let items = [];
let offsets = [];
let setters = [];
let set = 1; // px, one copy of the strip: the period at which it repeats
let span = 1; // px, everything laid out side by side

/** Lays the real items out, then adds inert copies until one loop covers the viewport. */
function layout() {
  track.querySelectorAll('[data-clone]').forEach((clone) => clone.remove());
  gsap.set(real, { x: 0 });
  const first = real[0];
  const last = real[real.length - 1];
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  set = last.offsetLeft + last.offsetWidth + gap - first.offsetLeft;
  const widest = Math.max(...real.map((item) => item.offsetWidth));
  const copies = Math.max(1, Math.ceil((viewport.clientWidth + widest) / set));
  const clones = [];
  for (let copy = 1; copy < copies; copy += 1) {
    real.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('data-clone', '');
      clone.setAttribute('aria-hidden', 'true');
      clone.inert = true;
      clones.push(clone);
    });
  }
  track.append(...clones);
  items = [...real, ...clones];
  offsets = items.map((item) => item.offsetLeft);
  span = set * copies;
  setters = items.map((item) => gsap.quickSetter(item, 'x', 'px'));
  render();
}

const at = () => Number(gsap.getProperty(proxy, 'x'));

/** Places every item where the proxy's position puts it, wrapped into the visible span. */
function render() {
  const position = at();
  const width = viewport.clientWidth;
  items.forEach((item, index) => {
    let spot = (position + offsets[index]) % span;
    if (spot < 0) spot += span;
    if (spot > width) spot -= span; // bring it round to the left edge instead
    setters[index](spot - offsets[index]);
  });
}

const nearest = () => Math.round(at() / set) * set;
let glide = null;
let slide = null;
let ambient = false;

const drag = Draggable.create(proxy, {
  type: 'x',
  trigger: viewport,
  inertia: !reducedMotion,
  zIndexBoost: false,
  dragClickables: true,
  cursor: 'grab',
  activeCursor: 'grabbing',
  snap: { x: (value) => Math.round(value / set) * set },
  onPress() {
    ambient = false;
    glide?.kill();
    slide?.kill();
    rest.kill();
  },
  onDrag: render,
  onThrowUpdate: render,
  onDragEnd: () => {
    // Without inertia Draggable never applies the snap, so land here instead.
    if (reducedMotion) land();
  },
})[0];

function land() {
  slide = gsap.to(proxy, {
    x: nearest(),
    duration: SNAP_TIME,
    ease: SNAP_EASE,
    onUpdate: render,
    onComplete: () => drag.update(),
  });
}

// A sideways wheel (or Shift + wheel) nudges the strip, then it lands on the nearest item.
const rest = gsap
  .delayedCall(WHEEL_SETTLE, () => {
    ambient = false;
    land();
  })
  .pause();
viewport.addEventListener(
  'wheel',
  (event) => {
    const along = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (!along || Math.abs(event.deltaY) > Math.abs(along)) return; // mostly vertical: let the page scroll
    event.preventDefault();
    ambient = false;
    glide?.kill();
    slide?.kill();
    gsap.killTweensOf(proxy);
    gsap.set(proxy, { x: at() - along });
    drag.update();
    render();
    rest.restart(true);
  },
  { passive: false },
);

// Hover nudge: glide a little way in, then keep drifting until the first press.
viewport.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse' || reducedMotion || drag.isPressed) return;
  ambient = true;
  glide = gsap.to(proxy, {
    x: at() - ENTER_GLIDE,
    duration: GLIDE_TIME,
    ease: 'power2.out',
    onUpdate: render,
    onComplete: () => drag.update(),
  });
});
viewport.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  ambient = false;
  glide?.kill();
});

gsap.ticker.add((time, deltaMS) => {
  if (!ambient || drag.isPressed || drag.isThrowing || slide?.isActive() || glide?.isActive()) return;
  gsap.set(proxy, { x: at() - (DRIFT * deltaMS) / 1000 });
  render();
});

// Links and images start a native drag that would swallow the gesture.
track.addEventListener('dragstart', (event) => event.preventDefault());

window.addEventListener('resize', () => {
  const phase = at();
  layout();
  gsap.set(proxy, { x: ((phase % span) + span) % span });
  drag.update();
  render();
});
layout();
