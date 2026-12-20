/**
 * The catchword device. The right-hand leaf of a spread carries the next page's first word
 * at its foot; turning the leaf, the word lifts off the corner, arcs across the gutter and
 * settles as the rubricated opening word of the newly revealed page. Click the leaf to turn
 * it; click again to turn it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_AT = 0.15; // seconds after the click when the leaf starts to turn
const FLIP_S = 1.15; // seconds the leaf takes to turn
const LIFT_AT = 0.32; // second the catchword lifts off the corner
const FLIGHT_S = 1.0; // seconds the word spends in the air
const APEX_LIFT = 0.32; // how high the word rises, as a share of the book's height
const LANDING_AT = 1.3; // second the word settles into its rubric slot
const PRINT_S = 0.2; // seconds the rest of the opening line takes to print
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const catchEl = document.querySelector('[data-catch]');
const flyer = document.querySelector('[data-flyer]');
const rubric = document.querySelector('[data-rubric]');
const rest = document.querySelector('[data-rest]');
const block = document.querySelector('[data-block]');
const wrap = document.querySelector('[data-bookwrap]');

let fw = 0;
let fh = 0;
let played = false;
const fly = { u: 0 };
let p0 = { x: 0, y: 0 };
let p2 = { x: 0, y: 0 };
let apex = { x: 0, y: 0 };

function placeFlyer() {
  const u = fly.u;
  const x = (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * apex.x + u * u * p2.x;
  const y = (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * apex.y + u * u * p2.y;
  flyer.style.transform = `translate(${x - fw / 2}px, ${y - fh / 2}px) scale(${0.5 + 0.5 * u}) rotate(${(-5 + 5 * u).toFixed(2)}deg)`;
}

function measure() {
  const wRect = wrap.getBoundingClientRect();
  const c = catchEl.getBoundingClientRect();
  const r = rubric.getBoundingClientRect();
  fw = flyer.offsetWidth;
  fh = flyer.offsetHeight;
  p0 = { x: c.left + c.width / 2 - wRect.left, y: c.top + c.height / 2 - wRect.top };
  p2 = { x: r.left + r.width / 2 - wRect.left, y: r.top + r.height / 2 - wRect.top };
  const lift = Math.max(60, wRect.height * APEX_LIFT);
  apex = { x: (p0.x + p2.x) / 2, y: Math.min(p0.y, p2.y) - lift };
  fly.u = 0;
  placeFlyer();
}

const tl = gsap.timeline({ paused: true });
tl.to(leaf, { rotationY: -180, duration: FLIP_S, ease: 'power2.inOut' }, FLIP_AT)
  .set(catchEl, { opacity: 0 }, LIFT_AT - 0.02)
  .set(flyer, { opacity: 1 }, LIFT_AT - 0.02)
  .to(fly, { u: 1, duration: FLIGHT_S, ease: 'power1.inOut', onUpdate: placeFlyer }, LIFT_AT)
  .to(rubric, { opacity: 1, duration: 0.14, ease: 'none' }, LANDING_AT)
  .to(flyer, { opacity: 0, duration: 0.12, ease: 'none' }, LANDING_AT + 0.02)
  .to(rest, { clipPath: 'inset(0 0% 0 0)', duration: PRINT_S, ease: 'none' }, LANDING_AT + 0.12)
  .to(block, { opacity: 1, duration: 0.18, ease: 'none' }, LANDING_AT + 0.12);

leaf.addEventListener('click', () => {
  if (tl.isActive()) return;
  if (!played || tl.reversed()) {
    measure();
    tl.play();
    played = true;
  } else {
    tl.reverse();
  }
});
