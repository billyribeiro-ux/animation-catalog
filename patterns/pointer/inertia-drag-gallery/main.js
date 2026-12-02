/**
 * Throw gallery: grab the shelf and let go, and it coasts on its momentum. Pulled past an end
 * it rubber-bands; a throw that reaches an end rebounds a few times before it settles. While
 * the pointer rests over the shelf without pressing, it glides a little and keeps drifting, as
 * a nudge that it moves.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_RESISTANCE = 0.72; // 1 stops dead at the end; lower lets a drag pull further past it
const RESISTANCE = 1400; // deceleration of a throw in px/s²; lower throws travel further
const MIN_DURATION = 0.3; // seconds even a slow throw lasts
const MAX_DURATION = 1.8; // seconds even a hard throw lasts
const BOUNCE_CARRY = 0.14; // rebound distance in px per px/s of the speed that reached the end
const BOUNCE_DECAY = 0.42; // share of the rebound each following bounce keeps
const BOUNCE_TIME = 0.36; // seconds of the first rebound
const BOUNCES = 4; // rebounds before the shelf rests against the end
const ENTER_GLIDE = 150; // px the shelf glides when the pointer enters
const GLIDE_TIME = 1.1; // seconds that glide takes
const DRIFT = 42; // px per second the shelf keeps drifting while hovered
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const viewport = document.querySelector('[data-gallery]');
const track = viewport.querySelector('.track');
const fill = document.querySelector('[data-progress]');

const end = () => Math.min(0, viewport.clientWidth - track.scrollWidth); // the far end, in px
const at = () => Number(gsap.getProperty(track, 'x'));
const paint = () => {
  fill.style.transform = `scaleX(${end() ? at() / end() : 0})`;
};

let glide = null;
let ambient = false;

const drag = Draggable.create(track, {
  type: 'x',
  bounds: { minX: end(), maxX: 0 },
  edgeResistance: EDGE_RESISTANCE,
  inertia: false, // release is handled below so the ends can rebound
  zIndexBoost: false,
  dragClickables: true,
  cursor: 'grab',
  activeCursor: 'grabbing',
  onPress() {
    ambient = false;
    glide?.kill();
    gsap.killTweensOf(track);
  },
  onDrag: paint,
  onDragEnd: release,
})[0];

/** The shelf has hit an end: it springs back inside, bounces off the end again, and so on. */
function rebound(edge, away) {
  const speed = Math.abs(InertiaPlugin.getVelocity(track).x);
  let reach = gsap.utils.clamp(24, 170, speed * BOUNCE_CARRY);
  let time = BOUNCE_TIME;
  gsap.set(track, { x: edge });
  const timeline = gsap.timeline({ onUpdate: paint });
  for (let bounce = 0; bounce < BOUNCES && reach > 4; bounce += 1) {
    timeline
      .to(track, { x: edge + away * reach, duration: time, ease: 'sine.out' })
      .to(track, { x: edge, duration: time * 0.85, ease: 'sine.in' });
    reach *= BOUNCE_DECAY;
    time *= 0.8;
  }
}

function release() {
  const limit = end();
  const x = at();
  const speed = InertiaPlugin.getVelocity(track).x;
  // Let go while pulled past an end: the rubber band takes it back.
  if (x > 0 || x < limit) {
    gsap.to(track, {
      x: gsap.utils.clamp(limit, 0, x),
      duration: reducedMotion ? 0 : 0.9,
      ease: 'elastic.out(1, 0.5)',
      onUpdate: paint,
    });
    return;
  }
  if (reducedMotion || Math.abs(speed) < 40) return;
  const heading = Math.sign(speed);
  gsap.to(track, {
    inertia: { x: { velocity: speed, resistance: RESISTANCE } },
    duration: { min: MIN_DURATION, max: MAX_DURATION },
    onUpdate: () => {
      const now = at();
      if (heading < 0 && now <= limit) {
        gsap.killTweensOf(track);
        rebound(limit, 1);
      } else if (heading > 0 && now >= 0) {
        gsap.killTweensOf(track);
        rebound(0, -1);
      } else {
        paint();
      }
    },
  });
}

// Hover nudge: glide a little way in, then keep drifting until the first press.
viewport.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse' || reducedMotion || drag.isPressed) return;
  ambient = true;
  glide = gsap.to(track, {
    x: Math.max(end(), at() - ENTER_GLIDE),
    duration: GLIDE_TIME,
    ease: 'power2.out',
    onUpdate: paint,
  });
});
viewport.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  ambient = false;
  glide?.kill();
});

gsap.ticker.add((time, deltaMS) => {
  if (!ambient || drag.isPressed || gsap.isTweening(track)) return;
  const next = Math.max(end(), at() - (DRIFT * deltaMS) / 1000);
  if (next === at()) return; // already resting at the far end
  gsap.set(track, { x: next });
  paint();
});

window.addEventListener('resize', () => {
  drag.applyBounds({ minX: end(), maxX: 0 });
  gsap.set(track, { x: gsap.utils.clamp(end(), 0, at()) });
  paint();
});
paint();
