/**
 * Volume slider expand. The speaker button sits next to a closed pill; hovering the button
 * smoothly stretches the pill out to reveal a volume rail with fill, knob and a percentage
 * readout, while the sound-wave arcs grow from the speaker. Leaving the row collapses it.
 * The knob itself is draggable to change the volume.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_WIDTH = 288;      // px of the pill while expanded
const CLOSED_WIDTH = 46;     // px of the pill at rest
const EXPAND = 1.8;          // seconds for the stretch open
const COLLAPSE = 0.45;       // seconds for the collapse
const FILL_IN = 1.3;         // seconds for the fill and readout to sweep in
const VOLUME = 62;           // starting volume, 0..100
// ---------------------------------------------------------------------------------------------

const group = document.querySelector('[data-group]');
const button = document.querySelector('[data-btn]');
const pill = document.querySelector('[data-pill]');
const rail = document.querySelector('[data-rail]');
const fill = document.querySelector('[data-fill]');
const knob = document.querySelector('[data-knob]');
const val = document.querySelector('[data-val]');
const arcs = document.querySelectorAll('.arc');

let volume = VOLUME;
let open = false;

function render() {
  fill.style.width = volume + '%';
  knob.style.left = volume + '%';
  val.textContent = String(Math.round(volume));
}
render();

let countTween = null;

function openUp() {
  if (open) return;
  open = true;
  group.classList.add('open');
  gsap.to(pill, { width: OPEN_WIDTH, duration: EXPAND, ease: 'power2.inOut' });
  gsap.to(val, { autoAlpha: 1, x: 0, duration: 0.5, delay: 0.35, ease: 'power2.out' });
  gsap.to(arcs, { opacity: 1, scale: 1, duration: 0.4, stagger: 0.09, delay: 0.2, ease: 'power2.out' });
  // The fill and the readout sweep up to the current volume as the pill opens.
  gsap.killTweensOf(fill);
  if (countTween) countTween.kill();
  const count = { v: 0 };
  gsap.fromTo(fill, { width: '0%' }, { width: volume + '%', duration: FILL_IN, delay: 0.4, ease: 'power2.out' });
  countTween = gsap.fromTo(count, { v: 0 }, {
    v: Math.round(volume),
    duration: FILL_IN,
    delay: 0.4,
    ease: 'power2.out',
    onUpdate: () => (val.textContent = String(Math.round(count.v))),
  });
}

function closeDown() {
  if (!open) return;
  open = false;
  group.classList.remove('open');
  gsap.killTweensOf(fill);
  if (countTween) countTween.kill();
  render();
  gsap.to(pill, { width: CLOSED_WIDTH, duration: COLLAPSE, ease: 'power2.in' });
  gsap.to(val, { autoAlpha: 0, x: 6, duration: 0.2, ease: 'power2.in' });
  gsap.to(arcs, { opacity: 0, scale: 0.6, duration: 0.25, ease: 'power2.in' });
}

button.addEventListener('pointerenter', openUp);
group.addEventListener('pointerleave', closeDown);

// Dragging the rail sets the volume.
let scrubbing = false;
function setFromEvent(event) {
  gsap.killTweensOf(fill);
  if (countTween) countTween.kill();
  const r = rail.getBoundingClientRect();
  volume = Math.min(100, Math.max(0, ((event.clientX - r.left) / r.width) * 100));
  render();
}
pill.addEventListener('pointerdown', (event) => {
  scrubbing = true;
  openUp();
  pill.setPointerCapture(event.pointerId);
  setFromEvent(event);
});
pill.addEventListener('pointermove', (event) => {
  if (scrubbing) setFromEvent(event);
});
pill.addEventListener('pointerup', () => (scrubbing = false));
pill.addEventListener('pointercancel', () => (scrubbing = false));
