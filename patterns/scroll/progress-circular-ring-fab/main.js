/**
 * Circular progress ring on a floating back-to-top button.
 *
 * An SVG circle's stroke-dashoffset is driven from the scroll position: at zero the whole
 * circumference is hidden, at the bottom the ring is closed. The dash values are written as
 * attributes (never from CSS, which would override them), and the percentage in the centre
 * counts along. Clicking the button glides the page back to the top with a tweened scrollTo.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 33; // px, matches the SVG circle geometry
const RETURN_DURATION = 1.2; // seconds for the click glide back to the top
// ---------------------------------------------------------------------------------------------

const fab = document.querySelector('[data-fab]');
const meter = document.querySelector('[data-meter]');
const pct = document.querySelector('[data-pct]');

const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
meter.setAttribute('stroke-dasharray', String(CIRCUMFERENCE));
meter.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE));

let progress = -1;

function render() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  if (Math.abs(p - progress) < 0.0004) return;
  progress = p;
  meter.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE * (1 - p)));
  const shown = Math.round(p * 100);
  const text = `${shown}%`;
  if (pct.textContent !== text) pct.textContent = text;
  const label = shown > 0 ? `Back to top — ${text} of the page read` : 'Progress ring — scroll to fill';
  if (fab.getAttribute('aria-label') !== label) fab.setAttribute('aria-label', label);
}

function frame() {
  render();
  requestAnimationFrame(frame);
}

fab.addEventListener('click', () => {
  const glide = { y: window.scrollY };
  gsap.to(glide, {
    y: 0,
    duration: RETURN_DURATION,
    ease: 'power3.inOut',
    overwrite: true,
    onUpdate: () => window.scrollTo(0, glide.y),
  });
});

window.addEventListener('resize', render);
requestAnimationFrame(frame);
