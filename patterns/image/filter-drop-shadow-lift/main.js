/**
 * Drop shadow lift. Hovering a framed print raises it off the wall and the drop-shadow filter
 * grows and softens beneath it, so the shadow alone carries the height. The tilt follows the
 * pointer through a short exponential lerp, and the whole state eases in and out rather than
 * snapping on enter and leave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 22; // px the print rises at full hover
const TILT_Y = 10; // deg of horizontal tilt at the print's edges
const TILT_X = 7; // deg of vertical tilt at the print's edges
const SHADOW_Y = 28; // extra shadow offset at full lift
const SHADOW_BLUR = 34; // extra shadow blur at full lift
const SHADOW_ALPHA = 0.2; // extra shadow opacity at full lift
const FOLLOW = 0.22; // seconds the state takes to catch its target
// ---------------------------------------------------------------------------------------------

const REST = { y: 8, blur: 14, alpha: 0.3 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const prints = [...document.querySelectorAll('.print')].map((el) => ({
  el,
  lift: 0,
  ry: 0,
  rx: 0,
  tLift: 0,
  tRy: 0,
  tRx: 0,
}));

function apply(it) {
  const oy = REST.y + SHADOW_Y * it.lift;
  const blur = REST.blur + SHADOW_BLUR * it.lift;
  const alpha = REST.alpha + SHADOW_ALPHA * it.lift;
  it.el.style.transform = `translateY(${(-LIFT * it.lift).toFixed(1)}px) rotateX(${it.rx.toFixed(2)}deg) rotateY(${it.ry.toFixed(2)}deg)`;
  it.el.style.filter = `drop-shadow(0 ${oy.toFixed(1)}px ${blur.toFixed(1)}px rgba(31, 26, 20, ${alpha.toFixed(2)}))`;
}

prints.forEach((it) => {
  it.el.addEventListener('pointerenter', () => {
    it.tLift = 1;
  });
  it.el.addEventListener('pointermove', (event) => {
    const rect = it.el.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    it.tRy = nx * 2 * TILT_Y;
    it.tRx = -ny * 2 * TILT_X;
  });
  it.el.addEventListener('pointerleave', () => {
    it.tLift = 0;
    it.tRy = 0;
    it.tRx = 0;
  });
  apply(it);
});

if (reduced) {
  // No motion: lift and shadow still respond, but land in one step without tilt.
  prints.forEach((it) => {
    const set = () => {
      it.lift = it.tLift;
      apply(it);
    };
    it.el.addEventListener('pointerenter', set);
    it.el.addEventListener('pointerleave', set);
  });
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt / FOLLOW);
    prints.forEach((it) => {
      it.lift += (it.tLift - it.lift) * k;
      it.ry += (it.tRy - it.ry) * k;
      it.rx += (it.tRx - it.rx) * k;
      apply(it);
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
