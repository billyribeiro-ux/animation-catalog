/**
 * Spotlight beam pass: two copies of the word are stacked — a muted charcoal base and a
 * bright top copy clipped by a soft diagonal mask band that acts as the light beam. The
 * band's mask position is steered toward the pointer with a lagging lerp, so the glow
 * glides after the cursor; when the pointer rests, a small ambient sway keeps the beam
 * drifting across the lettering.
 */
// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.08; // how fast the beam chases the pointer (0..1 per frame)
const MASK_SCALE = 3.2; // mask image size relative to the element
const SWAY_X = 34; // px of idle sway, horizontal
const SWAY_Y = 24; // px of idle sway, vertical
const POINTER_HOLD = 1.2; // seconds after a pointer move before idle sway resumes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const lit = document.querySelector('[data-lit]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1;
let height = 1;
let box = null; // the lit copy's viewport box: mask positions are relative to it, not to the page
const beam = { x: 0, y: 0 };
const pointer = { x: 0, y: 0, until: 0 };

const middle = () => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

function place() {
  width = window.innerWidth;
  height = window.innerHeight;
  box = lit.getBoundingClientRect();
  if (!beam.x) {
    const start = middle();
    beam.x = start.x;
    beam.y = start.y;
    pointer.x = beam.x;
    pointer.y = beam.y;
    apply();
  }
}

// The mask band sits at the centre of the oversized mask image. Mask positions are measured
// from the element's own box, so the image's centre goes on the beam point in that space.
function apply() {
  if (!box) return;
  const px = beam.x - box.left - (box.width * MASK_SCALE) / 2;
  const py = beam.y - box.top - (box.height * MASK_SCALE) / 2;
  const value = `${px.toFixed(1)}px ${py.toFixed(1)}px`;
  lit.style.webkitMaskPosition = value;
  lit.style.maskPosition = value;
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.until = performance.now() / 1000 + POINTER_HOLD;
  if (reduced) {
    beam.x = pointer.x;
    beam.y = pointer.y;
    apply();
  }
});

if (!reduced) {
  function frame(nowMs) {
    const t = nowMs / 1000;
    const held = t < pointer.until;
    // idle sway drifts around the middle of the word, where the lettering is
    const rest = box ? middle() : { x: width / 2, y: height / 2 };
    const targetX = held ? pointer.x : rest.x + Math.sin(t * 0.6) * SWAY_X * 3;
    const targetY = held ? pointer.y : rest.y + Math.cos(t * 0.75) * SWAY_Y * 3;
    beam.x += (targetX - beam.x) * LERP;
    beam.y += (targetY - beam.y) * LERP;
    apply();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', place);
place();
// the word's box changes once its font has loaded, and the mask is measured from that box
document.fonts.ready.then(place);
