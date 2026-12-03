/**
 * Tilt vinyl sleeve peek: hovering the album stage tilts the dark jacket in 3D space while
 * sliding the glossy grooved vinyl disc out from the right edge and shifting specular sheen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_X = 16; // max vertical pitch in degrees
const MAX_TILT_Y = 18; // max horizontal yaw in degrees
const REST_PEEK = 18; // px of vinyl edge peeking at rest
const HOVER_PEEK = 168; // max px the vinyl slides out on hover
const VINYL_SPIN = 34; // degrees the record rotates as it slides out
const SPRING_RATE = 9.5; // exponential damping rate for smooth tilt and glide
// ---------------------------------------------------------------------------------------------

const target = document.querySelector('[data-target]');
const rig = document.querySelector('[data-rig]');
const vinyl = document.querySelector('[data-vinyl]');
const gloss = document.querySelector('[data-gloss]');
const sheen = document.querySelector('[data-sheen]');
const shadow = document.querySelector('[data-shadow]');

const state = {
  rx: 0,
  ry: 0,
  peek: REST_PEEK,
  spin: 0,
  sheenX: 50,
  sheenY: 50,
  sheenOpacity: 0,
  tRx: 0,
  tRy: 0,
  tPeek: REST_PEEK,
  tSpin: 0,
  tSheenX: 50,
  tSheenY: 50,
  tSheenOpacity: 0,
};

function updateFromPointer(event) {
  const rect = target.getBoundingClientRect();
  // Measure relative to the jacket center (~37% across the hit area because the vinyl exits right).
  const sleeveCenterX = rect.left + rect.width * 0.37;
  const sleeveCenterY = rect.top + rect.height * 0.5;
  const nx = Math.max(-1, Math.min(1, (event.clientX - sleeveCenterX) / (rect.width * 0.42)));
  const ny = Math.max(-1, Math.min(1, (event.clientY - sleeveCenterY) / (rect.height * 0.46)));

  state.tRy = nx * MAX_TILT_Y;
  state.tRx = -ny * MAX_TILT_X;

  // Slide out prominently on hover, peaking further as pointer moves closer to the opening edge.
  const reach = 0.72 + 0.28 * Math.max(0, Math.min(1, (nx + 0.6) / 1.4));
  state.tPeek = REST_PEEK + (HOVER_PEEK - REST_PEEK) * reach;
  state.tSpin = VINYL_SPIN * (0.65 + 0.55 * (nx * 0.5 + 0.5) - ny * 0.25);

  state.tSheenX = 50 + nx * 36;
  state.tSheenY = 50 + ny * 36;
  state.tSheenOpacity = 0.92;
}

target.addEventListener('pointerenter', updateFromPointer);
target.addEventListener('pointermove', updateFromPointer);
target.addEventListener('pointerleave', () => {
  state.tRx = 0;
  state.tRy = 0;
  state.tPeek = REST_PEEK;
  state.tSpin = 0;
  state.tSheenX = 50;
  state.tSheenY = 50;
  state.tSheenOpacity = 0;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-SPRING_RATE * dt);

  state.rx += (state.tRx - state.rx) * k;
  state.ry += (state.tRy - state.ry) * k;
  state.peek += (state.tPeek - state.peek) * k;
  state.spin += (state.tSpin - state.spin) * k;
  state.sheenX += (state.tSheenX - state.sheenX) * k;
  state.sheenY += (state.tSheenY - state.sheenY) * k;
  state.sheenOpacity += (state.tSheenOpacity - state.sheenOpacity) * k;

  const lift = (state.peek - REST_PEEK) / (HOVER_PEEK - REST_PEEK);
  rig.style.transform = `translate3d(0, ${(-lift * 6).toFixed(2)}px, ${(lift * 22).toFixed(2)}px) rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg)`;
  vinyl.style.transform = `translate3d(${state.peek.toFixed(2)}px, 0, -14px) rotate(${state.spin.toFixed(2)}deg)`;
  gloss.style.transform = `rotate(${(state.ry * 2.4 - state.rx * 1.4).toFixed(2)}deg)`;
  sheen.style.opacity = state.sheenOpacity.toFixed(3);
  sheen.style.transform = `translate(${((state.sheenX - 50) * 0.85).toFixed(2)}%, ${((state.sheenY - 50) * 0.85).toFixed(2)}%)`;
  shadow.style.transform = `translate3d(${(-state.ry * 1.1).toFixed(2)}px, ${(18 + state.rx * 0.9).toFixed(2)}px, -54px) scale(${(1 + lift * 0.08).toFixed(3)})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
