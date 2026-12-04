/**
 * Auto sweep pendulum: a comparison divider glides back and forth across one photograph on a
 * sine wave, so it slows at each end and never stops. Left of the line is the camera
 * original, right of it the graded pass; the corner tags fade out when their side collapses.
 * Every frame is a pure function of the clock, so it loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 6.4; // seconds for one full there-and-back sweep
const RANGE = 0.44; // sweep amplitude around the centre, as a fraction of the width
const CENTER = 0.5; // midpoint of the sweep
const TAG_FADE = 0.16; // fraction of width over which a corner tag fades near its edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const tagBefore = document.querySelector('[data-tag-before]');
const tagAfter = document.querySelector('[data-tag-after]');

const clamp01 = (value) => Math.min(1, Math.max(0, value));

const frame = (nowMs) => {
  const t = nowMs / 1000;
  const p = CENTER + RANGE * Math.sin((t * Math.PI * 2) / PERIOD);
  stage.style.setProperty('--p', p.toFixed(4));
  readout.textContent = `SWEEP ${String(Math.round(p * 100)).padStart(3, '0')}`;
  tagBefore.style.opacity = clamp01((p - 0.06) / TAG_FADE).toFixed(3);
  tagAfter.style.opacity = clamp01((1 - 0.06 - p) / TAG_FADE).toFixed(3);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
