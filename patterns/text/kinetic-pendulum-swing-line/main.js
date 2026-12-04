/**
 * Pendulum swing. Each display line hangs from a top pivot on a thin rod and swings with
 * damped inertia: a gust re-excites the pendulum every PERIOD seconds and the angle follows
 * a damped cosine until the next gust. The gust direction alternates, so the sculpture keeps
 * trading sides instead of settling into a fixed rhythm.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const AMPLITUDE = [9, 12, 8]; // degrees of the first swing after a gust, one per line
const DECAY = 0.55; // how fast a swing loses energy, per second
const OMEGA = 3.6; // pendulum frequency in radians per second
const PERIOD = 3.4; // seconds between gusts
// ---------------------------------------------------------------------------------------------

const hangs = [...document.querySelectorAll('.hang')].map((el) => ({
  el,
  phase: Number(el.dataset.phase),
}));

gsap.ticker.add((time) => {
  const t = time; // the vendored gsap.ticker dispatches seconds (gsap-core.js: time / 1000)
  hangs.forEach(({ el, phase }, i) => {
    const clock = t + phase;
    const s = clock % PERIOD; // seconds since this line's last gust
    const gust = Math.floor(clock / PERIOD);
    const sign = gust % 2 === 0 ? 1 : -1;
    const angle = sign * AMPLITUDE[i] * Math.exp(-DECAY * s) * Math.cos(OMEGA * s);
    el.style.transform = `rotate(${angle.toFixed(3)}deg)`;
  });
});
