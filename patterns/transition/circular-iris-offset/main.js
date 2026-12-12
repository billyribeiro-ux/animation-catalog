/**
 * Offset circular iris transition.
 *
 * Contracts a circular CSS clip-path toward an off-center focal point (top-left), swaps the
 * active scene over a viewfinder reticle backdrop, and expands a new circular iris from the
 * opposite corner (bottom-right), tracked by a thin glowing aperture ring.
 */
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

// --- Tunables ---------------------------------------------------------------------------------
const CONTRACT_DURATION = 0.25; // seconds for the iris to close toward the focal point
const HOLD_DURATION = 0.05; // brief aperture dwell before opening from the opposite corner
const EXPAND_DURATION = 1.25; // seconds for the new iris to open from the opposite corner
const CLOSE_ORIGIN = [0.24, 0.28]; // normalized [x, y] focal point for contraction
const OPEN_ORIGIN = [0.78, 0.74]; // normalized [x, y] opposite corner for expansion
// Blooms quickly to ~90% open, then settles slowly, so mid-pass the circle already frames the
// incoming headline while a dark crescent still shows outside the ring.
const OPEN_EASE = CustomEase.create('iris-open', 'M0,0 C0.35,0.95 0.75,0.96 1,1');
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const scenes = [...document.querySelectorAll('[data-scene]')];
const ring = document.querySelector('[data-ring]');
const button = document.querySelector('[data-transition-btn]');

let activeIndex = 0;
let busy = false;

function maxRadiusFrom(nx, ny) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const px = nx * w;
  const py = ny * h;
  return Math.hypot(Math.max(px, w - px), Math.max(py, h - py));
}

function setIris(el, radiusPx, nx, ny) {
  const px = nx * stage.clientWidth;
  const py = ny * stage.clientHeight;
  el.style.clipPath = `circle(${radiusPx.toFixed(1)}px at ${px.toFixed(1)}px ${py.toFixed(1)}px)`;
  ring.style.left = `${px.toFixed(1)}px`;
  ring.style.top = `${py.toFixed(1)}px`;
  ring.style.width = `${(radiusPx * 2).toFixed(1)}px`;
  ring.style.height = `${(radiusPx * 2).toFixed(1)}px`;
}

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const incoming = scenes[nextIndex];

  const [closeX, closeY] = activeIndex === 0 ? CLOSE_ORIGIN : OPEN_ORIGIN;
  const [openX, openY] = activeIndex === 0 ? OPEN_ORIGIN : CLOSE_ORIGIN;
  const closeMax = maxRadiusFrom(closeX, closeY);
  const openMax = maxRadiusFrom(openX, openY);

  const iris = { r: closeMax };
  setIris(outgoing, closeMax, closeX, closeY);
  gsap.set(ring, { opacity: 1 });

  const tl = gsap.timeline({
    onComplete() {
      incoming.style.clipPath = 'none';
      outgoing.style.clipPath = 'none';
      gsap.set(ring, { opacity: 0 });
      activeIndex = nextIndex;
      button.textContent = activeIndex === 0 ? 'Contract Iris · Next' : 'Contract Iris · Back';
      busy = false;
    },
  });

  tl.to(iris, {
    r: 0,
    duration: CONTRACT_DURATION,
    ease: 'power2.inOut',
    onUpdate() {
      setIris(outgoing, iris.r, closeX, closeY);
    },
  })
    .call(
      () => {
        outgoing.classList.remove('is-active');
        incoming.classList.add('is-active');
        iris.r = 0;
        setIris(incoming, 0, openX, openY);
      },
      null,
      CONTRACT_DURATION + HOLD_DURATION * 0.5
    )
    .to(
      iris,
      {
        r: openMax,
        duration: EXPAND_DURATION,
        ease: OPEN_EASE,
        onUpdate() {
          setIris(incoming, iris.r, openX, openY);
        },
      },
      CONTRACT_DURATION + HOLD_DURATION
    );
}

button.addEventListener('click', runTransition);
