/**
 * Circular ripple expand.
 *
 * A CSS `clip-path: circle()` mask expands outward from the clicked trigger's center to the
 * farthest viewport corner while three concentric rings trail slightly behind the mask edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for the circular mask to reach full viewport radius
const RING_LAG = [0.02, 0.14, 0.28]; // seconds each concentric ring lags behind the mask edge
const RING_COLOR_DARK = '#63e2ff'; // ring accent when expanding into light view
const RING_COLOR_LIGHT = '#2563eb'; // ring accent when expanding into dark view
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const BUTTON_TEXT = ['Pulse to Daylight', 'Pulse to Nocturne'];

let activeIndex = 0;
let busy = false;

gsap.set(views[1], { clipPath: 'circle(0px at 50% 88%)' });

function maxCornerRadius(x, y) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(w - x, y),
    Math.hypot(x, h - y),
    Math.hypot(w - x, h - y),
  );
}

function runRipple(event) {
  if (busy) return;
  busy = true;

  const rect = trigger.getBoundingClientRect();
  const originX = event && event.clientX ? event.clientX : rect.left + rect.width / 2;
  const originY = event && event.clientY ? event.clientY : rect.top + rect.height / 2;
  const maxRadius = Math.ceil(maxCornerRadius(originX, originY)) + 24;

  const nextIndex = (activeIndex + 1) % views.length;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  const ringColor = nextIndex === 1 ? RING_COLOR_LIGHT : RING_COLOR_DARK;

  outgoing.classList.add('is-base');
  outgoing.classList.remove('is-entering');
  incoming.classList.remove('is-base');
  incoming.classList.add('is-entering');

  const maskState = { radius: 0 };
  gsap.set(incoming, {
    clipPath: `circle(0px at ${originX}px ${originY}px)`,
    scale: 1.04,
  });

  rings.forEach((ring) => {
    gsap.set(ring, {
      left: originX,
      top: originY,
      width: 0,
      height: 0,
      opacity: 0,
      borderColor: ringColor,
    });
  });

  const tl = gsap.timeline({
    onComplete() {
      incoming.classList.remove('is-entering');
      incoming.classList.add('is-base');
      outgoing.classList.remove('is-base');
      gsap.set(incoming, { clipPath: 'none', scale: 1 });
      gsap.set(outgoing, { clipPath: `circle(0px at ${originX}px ${originY}px)` });
      gsap.set(rings, { opacity: 0, width: 0, height: 0 });
      activeIndex = nextIndex;
      label.textContent = BUTTON_TEXT[activeIndex];
      busy = false;
    },
  });

  // Main circular clip-path expansion
  tl.to(
    maskState,
    {
      radius: maxRadius,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        incoming.style.clipPath = `circle(${maskState.radius.toFixed(1)}px at ${originX}px ${originY}px)`;
      },
    },
    0,
  );

  // Subtle depth settle on incoming view
  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);

  // Trailing concentric rings radiating from the same focal origin
  rings.forEach((ring, i) => {
    const delay = RING_LAG[i] ?? i * 0.12;
    const targetDiameter = maxRadius * 2.04;
    const peakOpacity = i === 0 ? 0.95 : i === 1 ? 0.65 : 0.4;
    const ringDuration = DURATION - delay * 0.35;

    tl.fromTo(
      ring,
      { width: 12, height: 12, opacity: peakOpacity },
      {
        width: targetDiameter,
        height: targetDiameter,
        duration: ringDuration,
        ease: EASE,
      },
      delay,
    );
    tl.to(
      ring,
      {
        opacity: 0,
        duration: ringDuration * 0.36,
        ease: 'power2.in',
      },
      delay + ringDuration * 0.64,
    );
  });
}

trigger.addEventListener('click', runRipple);
