/**
 * Zero-gravity monolith drift. A framed print hangs on near-invisible line in a dim hall:
 * three slow sine loops (yaw, pitch, bob) compose the float, a counter-moving cast shadow
 * sells the weightlessness, and a live tilt readout ticks under it. Pure CSS 3D perspective
 * driven by a clock — no library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_Y = 8; // degrees of yaw either side of centre
const TILT_X = 4.5; // degrees of pitch either side of centre
const TILT_Z = 1.4; // degrees of roll
const BOB = 16; // px of vertical float
const DRIFT = 12; // px of slow lateral drift
const FREQ_Y = 1.75; // yaw speed, rad/s — fast enough that stills 0.65 s apart read as different poses
const FREQ_X = 1.1; // pitch speed, rad/s
const FREQ_B = 1.7; // bob speed, rad/s
const FREQ_D = 2.0; // drift speed, rad/s
const FREQ_Z = 1.5; // roll speed, rad/s
// ---------------------------------------------------------------------------------------------

const frameEl = document.querySelector('[data-frame]');
const shadowEl = document.querySelector('[data-shadow]');
const rxEl = document.querySelector('[data-rx]');
const ryEl = document.querySelector('[data-ry]');
const altEl = document.querySelector('[data-alt]');

const signed = (value, digits, unit) =>
  `${value < 0 ? '\u2212' : '+'}${Math.abs(value).toFixed(digits).padStart(digits + 3, '0')}${unit}`;
const tilt = (value) => signed(value, 1, '\u00b0');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  // A visitor who asks for less motion gets the resting hang: a fixed, level frame.
  frameEl.style.transform = 'rotateX(-1.6deg) rotateY(4.2deg)';
  rxEl.textContent = tilt(-1.6);
  ryEl.textContent = tilt(4.2);
  altEl.textContent = signed(0, 2, ' m');
} else {
  let t0 = null;
  const loop = (now) => {
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    const ry = Math.sin(t * FREQ_Y) * TILT_Y;
    const rx = Math.cos(t * FREQ_X) * TILT_X;
    const rz = Math.sin(t * FREQ_Z) * TILT_Z;
    const y = Math.sin(t * FREQ_B) * BOB;
    const x = Math.sin(t * FREQ_D) * DRIFT;

    frameEl.style.transform =
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ` +
      `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    // The cast shadow slides the opposite way and softens as the frame climbs.
    shadowEl.style.transform =
      `translate3d(${(x - ry * 2.4).toFixed(1)}px, ${(30 - y * 1.2).toFixed(1)}px, 0) ` +
      `scale(${(1 - y / 300).toFixed(3)})`;
    shadowEl.style.opacity = (0.66 - y / 110).toFixed(3);

    rxEl.textContent = tilt(rx);
    ryEl.textContent = tilt(ry);
    altEl.textContent = signed(y / 100, 2, ' m');

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
