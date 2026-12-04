/**
 * Chromatic displacement. Three copies of the word — red, green, blue — each run through
 * their own turbulence-fed feDisplacementMap and are screen-blended back together. The
 * displacement amount of each channel breathes on a shared clock with phase offsets, so
 * the word keeps fringing apart and snapping back to white.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISP_MIN = 2; // calmest displacement, in pixels
const DISP_MAX = 16; // widest fringe, in pixels
const SPEED = 0.85; // rad/s of the shared breathing clock
const PHASE_GAP = 2.1; // radians between successive channels
// ---------------------------------------------------------------------------------------------

const channels = [
  { el: document.querySelector('[data-disp="r"]'), phase: 0 },
  { el: document.querySelector('[data-disp="g"]'), phase: PHASE_GAP },
  { el: document.querySelector('[data-disp="b"]'), phase: PHASE_GAP * 2 },
];

function frame(now) {
  const t = now / 1000;
  const mid = (DISP_MIN + DISP_MAX) / 2;
  const amp = (DISP_MAX - DISP_MIN) / 2;
  channels.forEach((channel) => {
    const scale = mid + amp * Math.sin(t * SPEED + channel.phase);
    channel.el.setAttribute('scale', scale.toFixed(2));
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
