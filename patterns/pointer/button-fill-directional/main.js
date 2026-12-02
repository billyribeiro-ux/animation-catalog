/**
 * Directional fill. On hover a fill wipes into the button from the side the pointer came from:
 * its edge races across along a diagonal that stays square to the pointer's path, then swings
 * flat on the far side. A second copy of the label rides on the fill and is clipped by the same
 * polygon, so the text changes colour exactly along that edge. On leave the fill slides out
 * through the side the pointer exited. Keyboard focus fills from the top.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = { duration: 0.32, ease: 'power2.out' }; // the edge races in along the diagonal
const SETTLE = { duration: 0.9, ease: 'power1.inOut' }; // then swings flat on the far side
const EXIT = { duration: 0.45, ease: 'power2.in' }; // the fill slides out through the exit side
const MIN_TILT = 30; // smallest diagonal, as a percent of the button's width or height
const MAX_TILT = 100; // 100 is the corner-to-corner diagonal
const RAMP = 30; // travel, in percent, over which an edge acquires its tilt
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const timed = ({ duration, ease }) => ({ duration: reduced ? 0 : duration, ease });
const tiltOf = gsap.utils.clamp(MIN_TILT, MAX_TILT);

// The last two pointer positions seen anywhere on the page: a button reads its direction of
// travel from the gap between the older one and the point where it entered or left.
const trail = [];
window.addEventListener('pointermove', (event) => {
  trail.push({ x: event.clientX, y: event.clientY });
  if (trail.length > 2) trail.shift();
});
const direction = (event) => {
  const from = trail[0] ?? event;
  return { dx: (event.clientX - from.x) || 0.01, dy: (event.clientY - from.y) || 0.01 };
};
const FROM_TOP = { dx: 0, dy: 1 };
const OUT_TOP = { dx: 0, dy: -1 };

document.querySelectorAll('.btn').forEach((button) => {
  const wipe = button.querySelector('.btn__wipe');
  // The wipe is the band between a trailing edge (f) and a leading edge (e) along one axis of
  // the button, in percent; 1 and 2 are the two ends of an edge. `vertical` picks the axis,
  // `mirror` measures from the far end, `flip` puts end 1 at the bottom or right.
  const state = { vertical: false, mirror: false, flip: false, f1: 0, f2: 0, e1: 0, e2: 0 };
  let active = null;
  let mode = '';

  const render = () => {
    const along = (u) => `${state.mirror ? 100 - u : u}%`;
    const across = (v) => `${state.flip ? 100 - v : v}%`;
    const points = [[state.f1, 0], [state.e1, 0], [state.e2, 100], [state.f2, 100]].map(([u, v]) =>
      state.vertical ? `${across(v)} ${along(u)}` : `${along(u)} ${across(v)}`,
    );
    gsap.set(wipe, { clipPath: `polygon(${points.join(', ')})` });
  };

  // Which axis the pointer travels along, and how far end 1 of the edge runs ahead of end 2 so
  // the edge stays square to the pointer's path (a corner approach gives a steeper diagonal).
  const aim = (dx, dy) => {
    const w = button.offsetWidth || 1;
    const h = button.offsetHeight || 1;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const tilt = horizontal ? (100 * dy * h) / (dx * w) : (100 * dx * w) / (dy * h);
    return { vertical: !horizontal, flip: tilt < 0, tilt: tiltOf(Math.abs(tilt)) };
  };

  const enter = ({ dx, dy }) => {
    if (active) {
      if (mode === 'enter') return active.progress() < 1 ? active.play() : undefined;
      if (active.progress() < 1) return active.reverse(); // came back while the fill was leaving
    }
    const { vertical, flip, tilt } = aim(dx, dy);
    Object.assign(state, { vertical, flip, mirror: vertical ? dy < 0 : dx < 0, f1: 0, f2: 0, e1: 0, e2: 0 });
    active?.kill();
    active = gsap
      .timeline({ onUpdate: render })
      .to(state, { e1: 100, e2: 100 - tilt, ...timed(SWEEP) }, 0)
      .to(state, { e2: 100, ...timed(SETTLE) });
    mode = 'enter';
  };

  const leave = ({ dx, dy }) => {
    if (!active) return;
    if (mode === 'leave') return active.progress() < 1 ? active.play() : undefined;
    if (active.progress() < 1) return active.reverse(); // left before the fill arrived
    const { vertical, flip, tilt } = aim(dx, dy);
    // Measured from the exit side this time, so the fill slides out toward zero.
    Object.assign(state, { vertical, flip, mirror: vertical ? dy > 0 : dx > 0 });
    const slide = { c: 100 };
    active.kill();
    active = gsap.to(slide, {
      c: 0,
      ...timed(EXIT),
      onUpdate() {
        const lean = tilt * Math.min(1, (100 - slide.c) / RAMP);
        state.e1 = slide.c - lean;
        state.e2 = slide.c;
        state.f1 = state.e1 - 100;
        state.f2 = state.e2 - 100;
        render();
      },
    });
    mode = 'leave';
  };

  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && enter(direction(event)));
  button.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && leave(direction(event)));
  button.addEventListener('focus', () => button.matches(':focus-visible') && enter(FROM_TOP));
  button.addEventListener('blur', () => leave(OUT_TOP));
});
