/**
 * Character-count progress ring. A small SVG ring sits in the corner of the composer and
 * fills clockwise as the note approaches its limit, easing sage to amber to red, while the
 * counter reads out. The dash offset is tweened, never stepped, so typing feels analog.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIMIT = 160; // hard limit, also set as the textarea's maxLength
const WARN_AT = 0.7; // fraction where the ring turns amber
const DANGER_AT = 0.9; // fraction where it turns red and the counter pops
const RING_TWEEN = 0.55; // seconds the ring lags behind the keystrokes
// ---------------------------------------------------------------------------------------------

const RADIUS = 11;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const COLORS = { ok: '#8a9a6b', warn: '#d99a2b', danger: '#cf4a38' };
const COUNT_IDLE = '#8d8574';

const input = document.querySelector('[data-composer-input]');
const ring = document.querySelector('[data-ring]');
const counter = document.querySelector('[data-counter]');
const post = document.querySelector('[data-post]');

input.setAttribute('maxlength', String(LIMIT));
ring.style.strokeDasharray = String(CIRCUMFERENCE);
ring.style.strokeDashoffset = String(CIRCUMFERENCE);

let zone = 'ok';

input.addEventListener('input', () => {
  const length = input.value.length;
  const fraction = Math.min(1, length / LIMIT);

  gsap.to(ring, {
    strokeDashoffset: CIRCUMFERENCE * (1 - fraction),
    duration: RING_TWEEN,
    ease: 'power2.out',
    overwrite: 'auto',
  });
  counter.textContent = `${length} / ${LIMIT}`;

  const next = fraction >= DANGER_AT ? 'danger' : fraction >= WARN_AT ? 'warn' : 'ok';
  if (next !== zone) {
    zone = next;
    gsap.to(ring, { stroke: COLORS[zone], duration: 0.45, overwrite: 'auto' });
    gsap.to(counter, { color: zone === 'danger' ? COLORS.danger : COUNT_IDLE, duration: 0.3, overwrite: 'auto' });
    if (zone === 'danger') {
      gsap.fromTo(counter, { scale: 1.18 }, { scale: 1, duration: 0.55, ease: 'back.out(3)', clearProps: 'transform' });
    }
  }

  if (length > 0 && post.disabled) {
    post.disabled = false;
    gsap.from(post, { scale: 0.82, duration: 0.5, ease: 'back.out(2.2)', clearProps: 'transform' });
  } else if (length === 0 && !post.disabled) {
    post.disabled = true;
  }
});
