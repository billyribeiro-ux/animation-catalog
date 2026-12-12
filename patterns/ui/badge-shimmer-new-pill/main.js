/**
 * "New feature" pill with a periodic diagonal light sheen. A wide skewed light bar glides
 * across the pill at constant velocity — fully off, then half-on over the left of the label,
 * then half-on over the right — clipped by the pill's rounded mask, while the accent dot
 * pulses on a sine. Every value is a pure function of the raw requestAnimationFrame
 * timestamp (milliseconds, divided to seconds), so the pill's phase is true wall-clock time
 * no matter when the frame lands; `firstMs` and `stepMs` in pattern.json hold the gate's
 * three captures to the rest, left-lit and right-lit stops of one pass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHEEN_PASS = 2.4; // seconds for one pass of the light bar
const SHEEN_HOLD = 0.06; // fraction of a pass the bar rests just off either edge
const SHEEN_FROM = -140; // xPercent at the left turn — the bar starts fully off the pill
const SHEEN_TO = 240; // xPercent at the right turn — fully off the pill's right edge
const DOT_PULSE = 1.1; // seconds per pulse of the accent dot
// ----------------------------------------------------------------------------------------------

const sheen = document.querySelector('[data-sheen]');
const dot = document.querySelector('[data-dot]');

const frame = (now) => {
  const t = now / 1000; // rAF hands us milliseconds

  // Triangle wave 0→1→0 across two passes, with a short hold at each end.
  const phase = (t % (SHEEN_PASS * 2)) / SHEEN_PASS; // 0..2
  const tri = phase <= 1 ? phase : 2 - phase;
  const held = Math.min(1, Math.max(0, (tri - SHEEN_HOLD) / (1 - SHEEN_HOLD * 2)));
  sheen.style.transform = `translateX(${(SHEEN_FROM + (SHEEN_TO - SHEEN_FROM) * held).toFixed(2)}%) skewX(-18deg)`;

  const pulse = 0.5 + 0.5 * Math.sin((t / DOT_PULSE) * Math.PI * 2 - Math.PI / 2);
  dot.style.transform = `scale(${(1 + 0.45 * pulse).toFixed(3)})`;
  dot.style.opacity = (1 - 0.55 * pulse).toFixed(3);

  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
