/**
 * Isometric extruded typography. The headline is stacked from copies translated along
 * the z axis behind the base text; the stack is tilted onto an isometric view and turns
 * smoothly across a range that never takes the letters past a readable angle. A live
 * readout reports the current rotation.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = 16; // stacked copies behind the face of the word
const LAYER_DEPTH = 3; // px between successive copies on the z axis
const NEAR = [74, 85, 216]; // rgb of the layer nearest the face (indigo)
const FAR = [16, 20, 44]; // rgb of the deepest layer (near-black blue)
const TILT = { x: -22, y: -26 }; // the fixed isometric view, degrees
const SPIN_RANGE = 40; // the stack turns between -SPIN_RANGE and +SPIN_RANGE degrees
const HALF_CYCLE = 2.6; // seconds to swing from one end of the range to the other
// ---------------------------------------------------------------------------------------------

const spin = document.querySelector('[data-spin]');
const thetaEl = document.querySelector('[data-theta]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Build the extrusion: copies behind the face, each a step darker toward the back.
const word = spin.textContent;
const mix = (t) => {
  const c = NEAR.map((v, i) => Math.round(v + (FAR[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};
for (let i = 1; i <= LAYERS; i++) {
  const layer = document.createElement('span');
  layer.className = 'layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.textContent = word;
  layer.style.color = mix(i / LAYERS);
  layer.style.transform = `translateZ(${(-i * LAYER_DEPTH).toFixed(1)}px)`;
  spin.prepend(layer);
}

gsap.set('.tilt', { rotationX: TILT.x, rotationY: TILT.y });

if (!reduced) {
  gsap.set(spin, { rotation: -SPIN_RANGE });
  gsap.to(spin, { rotation: SPIN_RANGE, duration: HALF_CYCLE, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}

// Live angle readout.
gsap.ticker.add(() => {
  const angle = gsap.getProperty(spin, 'rotation');
  thetaEl.textContent = (angle < 0 ? '\u03b8 \u2212' : '\u03b8 +') + Math.abs(angle).toFixed(1) + '\u00b0';
});
