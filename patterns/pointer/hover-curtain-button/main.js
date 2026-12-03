/**
 * Directional liquid-curtain outline buttons.
 *
 * On pointerenter we measure which edge (top, right, bottom, left) is closest to the
 * pointer's entry coordinates, position the curved fill layer just outside that edge,
 * and sweep it smoothly across the button while flattening its leading curve.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 0.72; // seconds for the liquid curtain to fill the button
const LEAVE_DURATION = 0.52; // seconds for the curtain to recede on pointer leave
const SHEEN_STRENGTH = 1.0; // multiplier for internal highlight tracking
const CURVE_DEPTH = '44%'; // border-radius of the leading liquid edge at entry
// ---------------------------------------------------------------------------------------------

const buttons = [...document.querySelectorAll('[data-curtain-btn]')];
const readout = document.querySelector('[data-readout]');

function closestEdge(event, rect) {
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const dists = [
    { edge: 'top', d: Math.abs(y) },
    { edge: 'bottom', d: Math.abs(rect.height - y) },
    { edge: 'left', d: Math.abs(x) },
    { edge: 'right', d: Math.abs(rect.width - x) },
  ];
  dists.sort((a, b) => a.d - b.d);
  return dists[0].edge;
}

function edgeOffset(edge) {
  if (edge === 'top') return { xPercent: 0, yPercent: -105 };
  if (edge === 'bottom') return { xPercent: 0, yPercent: 105 };
  if (edge === 'right') return { xPercent: 105, yPercent: 0 };
  return { xPercent: -105, yPercent: 0 };
}

buttons.forEach((btn) => {
  const fill = btn.querySelector('.curtain-fill');
  const sheen = btn.querySelector('.curtain-sheen');
  const edgeTag = btn.querySelector('[data-edge]');

  gsap.set(fill, { xPercent: -105, yPercent: 0, borderRadius: CURVE_DEPTH });

  btn.addEventListener('pointerenter', (event) => {
    const rect = btn.getBoundingClientRect();
    const edge = closestEdge(event, rect);
    const start = edgeOffset(edge);

    btn.classList.add('is-active');
    edgeTag.textContent = edge.toUpperCase();
    readout.textContent = `${edge.toUpperCase()} EDGE`;

    gsap.killTweensOf(fill);
    gsap.set(fill, {
      xPercent: start.xPercent,
      yPercent: start.yPercent,
      borderRadius: CURVE_DEPTH,
    });
    gsap.to(fill, {
      xPercent: 0,
      yPercent: 0,
      borderRadius: '0%',
      duration: SWEEP_DURATION,
      ease: 'power3.out',
    });

    gsap.to(sheen, {
      opacity: 1,
      left: event.clientX - rect.left,
      top: event.clientY - rect.top,
      duration: 0.35,
      ease: 'power2.out',
    });
  });

  btn.addEventListener('pointermove', (event) => {
    const rect = btn.getBoundingClientRect();
    const localX = (event.clientX - rect.left) * SHEEN_STRENGTH;
    const localY = (event.clientY - rect.top) * SHEEN_STRENGTH;
    gsap.to(sheen, {
      left: localX,
      top: localY,
      duration: 0.28,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });

  btn.addEventListener('pointerleave', (event) => {
    const rect = btn.getBoundingClientRect();
    const edge = closestEdge(event, rect);
    const end = edgeOffset(edge);

    btn.classList.remove('is-active');
    edgeTag.textContent = 'READY';

    gsap.killTweensOf(fill);
    gsap.to(fill, {
      xPercent: end.xPercent,
      yPercent: end.yPercent,
      borderRadius: CURVE_DEPTH,
      duration: LEAVE_DURATION,
      ease: 'power2.inOut',
    });
    gsap.to(sheen, { opacity: 0, duration: 0.25 });
  });
});
