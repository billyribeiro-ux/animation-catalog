/**
 * Cursor spotlight mask.
 *
 * The page shows a desaturated print of the landscape; a second, full-colour copy sits
 * exactly on top of it under a radial-gradient mask centred on the lamp. The pointer
 * sets a target, a frame loop lerps the lamp toward it so the light trails the cursor,
 * and the lamp radius breathes gently so the light never sits perfectly still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.085; // share of the remaining distance the lamp covers each frame
const LAMP_RADIUS = 250; // px radius of the lit circle
const BREATH = 0.05; // how far the radius breathes, as a share of LAMP_RADIUS
const BREATH_RATE = 1.6; // breaths per second-ish
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lit = document.querySelector('[data-lit]');
const glow = document.querySelector('[data-glow]');
const readout = document.querySelector('[data-readout]');

const lamp = {
  x: window.innerWidth / 2,
  y: window.innerHeight / 2,
  tx: window.innerWidth / 2,
  ty: window.innerHeight / 2,
};

function setTarget(event) {
  const box = stage.getBoundingClientRect();
  lamp.tx = event.clientX - box.left;
  lamp.ty = event.clientY - box.top;
}
window.addEventListener('pointermove', setTarget);

const pad = (value) => String(Math.round(value)).padStart(4, '0');

function frame(timeMs) {
  const time = timeMs / 1000;
  lamp.x += (lamp.tx - lamp.x) * FOLLOW;
  lamp.y += (lamp.ty - lamp.y) * FOLLOW;
  const radius = LAMP_RADIUS * (1 + BREATH * Math.sin(time * BREATH_RATE * Math.PI * 2));
  const gradient = `radial-gradient(circle ${radius.toFixed(1)}px at ${lamp.x.toFixed(1)}px ${lamp.y.toFixed(1)}px, #000 0% 55%, transparent 100%)`;
  lit.style.webkitMaskImage = gradient;
  lit.style.maskImage = gradient;
  glow.style.transform = `translate(${lamp.x.toFixed(1)}px, ${lamp.y.toFixed(1)}px) scale(${(radius / LAMP_RADIUS).toFixed(3)})`;
  readout.textContent = `${pad(lamp.x)} · ${pad(lamp.y)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
