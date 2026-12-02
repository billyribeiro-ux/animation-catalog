/**
 * Mockup device float: a smartphone hardware frame levitates and tilts smoothly in 3D space
 * using phase-offset harmonic curves, driving specular glass glare, an inverse ground shadow,
 * and depth-separated satellite UI cards. Pointer movement blends subtly on top.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOAT_PERIOD = 3.2; // seconds for one vertical levitation cycle
const FLOAT_AMPLITUDE = 26; // pixels of vertical travel up and down
const TILT_Y_MAX = 20; // degrees of horizontal 3D yaw tilt
const TILT_X_MAX = 11; // degrees of vertical 3D pitch tilt
const ROLL_Z_MAX = 4.5; // degrees of gentle banking roll
const SATELLITE_OFFSET = 14; // extra parallax drift on floating UI chips
const POINTER_INFLUENCE = 10; // extra tilt degrees added when hovering with a pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rig = document.querySelector('[data-rig]');
const shadow = document.querySelector('[data-shadow]');
const glare = document.querySelector('[data-glare]');
const satTop = document.querySelector('[data-sat-top]');
const satBottom = document.querySelector('[data-sat-bottom]');

const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
const startTime = performance.now();

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
});
stage.addEventListener('pointerleave', () => {
  pointer.x = 0;
  pointer.y = 0;
});

function update() {
  // Drive from wall-clock seconds so motion stays accurate regardless of frame rate.
  const t = (performance.now() - startTime) / 1000;
  const omega = (Math.PI * 2) / FLOAT_PERIOD;

  pointer.smoothX += (pointer.x - pointer.smoothX) * 0.08;
  pointer.smoothY += (pointer.y - pointer.smoothY) * 0.08;

  const lift = Math.sin(t * omega);
  const sway = Math.cos(t * omega * 0.85);
  const pitch = Math.sin(t * omega * 0.65 + 0.9);

  const y = -lift * FLOAT_AMPLITUDE;
  const rotY = sway * TILT_Y_MAX + pointer.smoothX * POINTER_INFLUENCE;
  const rotX = pitch * TILT_X_MAX - pointer.smoothY * POINTER_INFLUENCE * 0.7;
  const rotZ = sway * ROLL_Z_MAX;

  gsap.set(rig, {
    y,
    rotationY: rotY,
    rotationX: rotX,
    rotationZ: rotZ,
    force3D: true,
  });

  // Shadow shrinks and softens as the device rises higher above the floor.
  const shadowScale = 1 - lift * 0.16;
  const shadowOpacity = 0.72 - lift * 0.22;
  gsap.set(shadow, {
    scaleX: shadowScale,
    scaleY: shadowScale * 0.95,
    x: sway * 24,
    opacity: shadowOpacity,
  });

  // Specular glass glare glides across the screen proportional to tilt.
  gsap.set(glare, {
    xPercent: sway * 26,
    yPercent: pitch * 14,
    opacity: 0.55 + (sway + 1) * 0.22,
  });

  // Floating satellite chips travel with slightly lagged phase for layered depth.
  const satWave = Math.sin(t * omega - 0.6);
  gsap.set(satTop, {
    y: -satWave * SATELLITE_OFFSET,
    x: sway * 10,
    z: 68,
  });
  gsap.set(satBottom, {
    y: satWave * SATELLITE_OFFSET * 0.85,
    x: -sway * 12,
    z: 54,
  });
}

gsap.ticker.add(update);
update();
