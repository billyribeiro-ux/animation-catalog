/**
 * Cyber duotone cycle. Three stacked copies of the photograph each carry their own SVG
 * duotone filter — luminance mapped to a shadow ink and a light ink — and a repeating
 * GSAP timeline crossfades one pair into the next while a slow scale drift keeps the plate
 * alive under the fades. The active pair is named and shown as ink chips beside the press.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSS = 1.2; // seconds one crossfade takes
const HOLD = 0.4; // seconds a pair stays fully in
const DRIFT_SCALE = 1.06; // peak scale of the slow breathing zoom
const DRIFT_TIME = 9; // seconds of the breathing zoom, each way
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('.plate')].filter((p) => !p.classList.contains('base'));
const chips = [...document.querySelectorAll('.chip')];
const nameEl = document.querySelector('[data-name]');
const idxEl = document.querySelector('[data-idx]');
const NAMES = ['Cobalt / Bone', 'Ultraviolet / Glacier', 'Oxide / Rose'];

gsap.set(plates, { opacity: (i) => (i === 0 ? 1 : 0) });

const SEG = CROSS + HOLD;
const cycle = gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' } });
plates.forEach((plate, i) => {
  const at = i * SEG;
  cycle.to(plate, { opacity: 0, duration: CROSS }, at).to(
    plates[(i + 1) % plates.length],
    { opacity: 1, duration: CROSS },
    at
  );
});

// A slow breathing zoom so the plate never sits perfectly still between inks.
gsap.to('.stack', {
  scale: DRIFT_SCALE,
  duration: DRIFT_TIME,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

let shown = -1;
gsap.ticker.add(() => {
  const slot = Math.min(plates.length - 1, Math.floor(cycle.time() / SEG));
  const arriving = (slot + 1) % plates.length;
  if (arriving !== shown) {
    shown = arriving;
    nameEl.textContent = NAMES[arriving];
    idxEl.textContent = `0${arriving + 1} / 0${plates.length}`;
    chips.forEach((chip, i) => chip.classList.toggle('on', i === arriving));
  }
});
