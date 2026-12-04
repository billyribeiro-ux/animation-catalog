/**
 * Lenticular tilt swap. The plate is a field of vertical lenslets (PERIOD px each). Two
 * headline layers are interlaced by complementary stripe masks; the pointer-driven viewing
 * angle slides the split point of every lenslet, so one headline strips away into the other
 * exactly like a lenticular print. The framed plate tilts in 3D and a sheen band tracks the
 * light. When the pointer rests, a slow ambient sway keeps the print alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 18; // px per lenslet
const MAX_TILT = 26; // degrees of plate rotation at full tilt
const PARALLAX = 10; // px the two headline layers shear apart at full tilt
const FOLLOW = 0.09; // lerp factor: how fast the plate chases the pointer
const IDLE_AFTER = 2.2; // seconds without a pointer before the ambient sway takes over
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const layerA = document.querySelector('[data-layer-a]');
const layerB = document.querySelector('[data-layer-b]');
const sheen = document.querySelector('[data-sheen]');
const readout = document.querySelector('[data-readout]');

plate.style.setProperty('--period', `${PERIOD}px`);

let targetX = 0;
let targetY = 0;
let currentX = 0.22; // opens mostly on DAYLIGHT before the first pointer move
let currentY = 0;
let lastMove = -1e9;

window.addEventListener('pointermove', (event) => {
  targetX = (event.clientX / window.innerWidth) * 2 - 1;
  targetY = (event.clientY / window.innerHeight) * 2 - 1;
  lastMove = performance.now();
});

function frame(now) {
  const idle = now - lastMove > IDLE_AFTER * 1000;
  const wantedX = idle ? Math.sin(now * 0.00042) * 0.8 : targetX;
  const wantedY = idle ? Math.cos(now * 0.00027) * 0.45 : targetY;
  currentX += (wantedX - currentX) * FOLLOW;
  currentY += (wantedY - currentY) * FOLLOW;

  // split travels one full lens period across the tilt range: 0 = MOONLIGHT, PERIOD = DAYLIGHT
  const split = (currentX * 0.5 + 0.5) * PERIOD;
  const degY = currentX * MAX_TILT * 0.6;
  const degX = -currentY * MAX_TILT * 0.34;

  plate.style.transform = `perspective(1100px) rotateX(${degX.toFixed(2)}deg) rotateY(${degY.toFixed(2)}deg)`;
  plate.style.setProperty('--split', `${split.toFixed(2)}px`);
  layerA.style.transform = `translate3d(${(-currentX * PARALLAX).toFixed(2)}px, ${(-currentY * 5).toFixed(2)}px, 0)`;
  layerB.style.transform = `translate3d(${(currentX * PARALLAX).toFixed(2)}px, ${(currentY * 5).toFixed(2)}px, 0)`;
  sheen.style.backgroundPositionX = `${(50 + currentX * 48).toFixed(1)}%`;
  readout.textContent = `${degY >= 0 ? '+' : '−'}${Math.abs(degY).toFixed(1).padStart(4, '0')}°`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
