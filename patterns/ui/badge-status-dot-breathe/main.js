/**
 * Status dot breathe. Each presence dot is a solid core over a blurred halo; a slow sine per
 * dot drives core scale, halo spread and glow strength with per-row phase offsets, so the
 * panel never pulses in unison, and the "in a call" dot emits an expanding ring. Every value
 * is a pure function of the raw requestAnimationFrame timestamp (milliseconds, divided to
 * seconds), written straight to styles — true wall-clock phase in any frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_TIME = 4.2; // seconds per breath (top of a breath to the next)
const BREATH_DEPTH = 0.14; // how far the core swells, as a fraction of itself
const GLOW_MIN = 0.22; // halo opacity at the bottom of a breath
const GLOW_MAX = 1; // halo opacity at the top of a breath
const SPREAD_MIN = 0.82; // halo scale at the bottom of a breath
const SPREAD_MAX = 1.22; // halo scale at the top of a breath
const RING_CYCLE = 2.4; // seconds between rings on the "in a call" dot
const RING_TIME = 1.5; // seconds one ring takes to expand and fade
// ----------------------------------------------------------------------------------------------

const dots = [...document.querySelectorAll('.people .dot')].map((dot, i) => ({
  halo: dot.querySelector('.halo'),
  core: dot.querySelector('.core'),
  phase: i * 1.7, // each row breathes on its own part of the curve
  speed: ((Math.PI * 2) / BREATH_TIME) * (0.9 + (i % 3) * 0.12),
}));

const ring = document.querySelector('.people .ring');

const easeOutCubic = (p) => 1 - (1 - p) ** 3;

const frame = (now) => {
  const t = now / 1000; // rAF hands us milliseconds

  for (const d of dots) {
    const s = 0.5 + 0.5 * Math.sin(t * d.speed + d.phase); // 0..1
    d.halo.style.opacity = (GLOW_MIN + (GLOW_MAX - GLOW_MIN) * s).toFixed(3);
    d.halo.style.transform = `scale(${(SPREAD_MIN + (SPREAD_MAX - SPREAD_MIN) * s).toFixed(3)})`;
    d.core.style.transform = `scale(${(1 + BREATH_DEPTH * s).toFixed(3)})`;
  }

  // The call dot's ring: one element cycling — expand and fade, brief dark gap, repeat.
  const p = (t % RING_CYCLE) / RING_TIME;
  if (ring) {
    if (p <= 1) {
      ring.style.opacity = (0.6 * (1 - p)).toFixed(3);
      ring.style.transform = `scale(${(0.8 + 2.6 * easeOutCubic(p)).toFixed(3)})`;
    } else {
      ring.style.opacity = '0';
    }
  }

  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
