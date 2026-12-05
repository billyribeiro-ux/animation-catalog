/**
 * Chromatic bloom glow — the Orton effect. A copy of the photograph is blurred, brightened
 * and screened back over the original inside an isolated figure, and its opacity and scale
 * breathe on slow sine loops so the highlights bloom and recede like fog. A small readout
 * mirrors the current bloom amount. No library, just a clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE = 0.5; // resting opacity of the screened bloom copy
const AMP = 0.42; // how far the pulse travels either way
const SPEED = 2.6; // pulse speed, rad/s
const SWAY_X = 26; // px the glow sways horizontally
const SWAY_Y = 18; // px the glow sways vertically
const DRIFT = 0.02; // extra scale of the slow breathing zoom
const LIFT = 1.06; // base scale that hides the blur's faded edges under the sway
// ---------------------------------------------------------------------------------------------

const bloom = document.querySelector('[data-bloom]');
const meter = document.querySelector('[data-meter]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  bloom.style.opacity = String(BASE);
  bloom.style.transform = `scale(${LIFT})`;
  meter.textContent = `ORTON +${String(Math.round(BASE * 100)).padStart(3, '0')}%`;
} else {
  let t0 = null;
  const loop = (now) => {
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    // Two incommensurate sines so stills taken a beat apart can never land on the same phase.
    const op = BASE + AMP * (0.62 * Math.sin(t * SPEED) + 0.38 * Math.sin(t * SPEED * 0.55 + 1.7));
    const dx = Math.sin(t * SPEED * 0.53) * SWAY_X;
    const dy = Math.cos(t * SPEED * 0.41) * SWAY_Y;
    bloom.style.opacity = op.toFixed(3);
    bloom.style.transform =
      `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) ` +
      `scale(${(LIFT + DRIFT * Math.sin(t * SPEED * 0.29 + 1)).toFixed(4)})`;
    meter.textContent = `ORTON +${String(Math.round(op * 100)).padStart(3, '0')}%`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
