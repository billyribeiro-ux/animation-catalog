/**
 * Range slider with a drawn fill and a thumb that grows while the slider is in use. A native
 * range input handles pointer and keyboard; script mirrors its value onto a thumb, a fill, a
 * value bubble and the reading sample, gliding to the new value instead of snapping to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN = 14; // smallest text size
const MAX = 24; // largest text size
const GLIDE = 0.7; // seconds to reach a value set by a click on the track or an arrow key
const GLIDE_EASE = 'power3.out';
const DRAG_GLIDE = 0.12; // seconds to catch up while the thumb is being dragged
const GROW = 1.45; // scale of the thumb while the slider is hovered, pressed or focused
const GROW_TIME = 0.35; // seconds for the thumb to grow
const GROW_EASE = 'back.out(2.2)';
const HALO = 0.16; // opacity of the halo behind the grown thumb
const FADE = 0.3; // seconds for the halo and the value bubble
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const slider = document.querySelector('[data-slider]');
const input = slider.querySelector('input');
const track = slider.querySelector('.slider__track');
const fill = slider.querySelector('[data-fill]');
const thumb = slider.querySelector('[data-thumb]');
const ball = slider.querySelector('[data-ball]');
const halo = slider.querySelector('[data-halo]');
const bubble = slider.querySelector('[data-bubble]');
const ticks = gsap.utils.toArray('.slider__ticks i');
const readout = document.querySelector('[data-readout]');
const preview = document.querySelector('[data-preview]');

const view = { value: Number(input.value) }; // what is on screen; it tweens toward the input's value
let glide = null;
let pressed = false;
let dragged = false;

function render() {
  const x = ((view.value - MIN) / (MAX - MIN)) * track.offsetWidth;
  const value = Math.round(view.value);
  gsap.set(thumb, { x });
  fill.style.width = `${x}px`;
  bubble.textContent = `${value} pt`;
  readout.textContent = value;
  preview.style.fontSize = `${view.value}px`;
  input.setAttribute('aria-valuetext', `${value} points`);
  ticks.forEach((tick, index) => tick.classList.toggle('is-on', index <= value - MIN));
}

// A click on the track or an arrow key glides; a drag follows the pointer closely.
function glideTo(value) {
  glide?.kill();
  glide = gsap.to(view, {
    value,
    duration: seconds(pressed && dragged ? DRAG_GLIDE : GLIDE),
    ease: GLIDE_EASE,
    onUpdate: render,
  });
}

// The thumb grows, and the bubble appears, while the slider is hovered or focused.
function sync() {
  const hot = input.matches(':hover') || document.activeElement === input;
  gsap.to(ball, { scale: hot ? GROW : 1, duration: seconds(GROW_TIME), ease: hot ? GROW_EASE : 'power2.out', overwrite: true });
  gsap.to(halo, { opacity: hot ? HALO : 0, duration: seconds(FADE), overwrite: true });
  gsap.to(bubble, { opacity: hot ? 1 : 0, y: hot ? 0 : 8, duration: seconds(FADE), ease: 'power3.out', overwrite: true });
}

['pointerenter', 'pointerleave', 'focus', 'blur'].forEach((type) => input.addEventListener(type, sync));
input.addEventListener('pointerdown', () => {
  pressed = true;
  dragged = false;
  gsap.fromTo(halo, { scale: 1 }, { scale: 1.5, duration: seconds(0.5), ease: 'power2.out' });
});
input.addEventListener('pointermove', () => {
  if (pressed) dragged = true;
});
['pointerup', 'pointercancel'].forEach((type) =>
  input.addEventListener(type, () => {
    pressed = false;
    dragged = false;
  }),
);
input.addEventListener('input', () => glideTo(Number(input.value)));
window.addEventListener('resize', () => {
  glide?.kill();
  view.value = Number(input.value);
  render();
});

render();
