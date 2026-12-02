/**
 * Press depth: the key sinks into its well when it is pressed — it drops by TRAVEL px while
 * its thick side wall and drop shadow collapse to nothing — and latches there, because a
 * click cannot be held. A second press springs it back out with an elastic overshoot. The
 * lamp and the output meter follow the state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 14; // px the key sinks when pressed
const PRESS = { duration: 0.13, ease: 'power3.in' }; // the way down
const RELEASE = { duration: 0.9, ease: 'elastic.out(1, 0.55)' }; // the way back out
// Same shadow count and order in both, so the collapse can be tweened.
const RAISED =
  '0 14px 0 #a8a294, 0 18px 0 #6f6a61, 0 30px 34px rgba(0, 0, 0, 0.55), inset 0 -3px 6px rgba(0, 0, 0, 0.14), inset 0 2px 2px rgba(255, 255, 255, 0.8)';
const PRESSED =
  '0 0 0 #a8a294, 0 4px 0 #6f6a61, 0 10px 14px rgba(0, 0, 0, 0.55), inset 0 -3px 6px rgba(0, 0, 0, 0.2), inset 0 2px 2px rgba(255, 255, 255, 0.5)';
const BARS = 18; // segments in the output meter
const REFRESH = 110; // ms between new level targets in the meter
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const panel = document.querySelector('.panel');
const key = document.querySelector('[data-key]');
const status = document.querySelector('[data-status]');
const meter = document.querySelector('[data-meter]');
const bars = [];
for (let index = 0; index < BARS; index++) {
  const bar = document.createElement('i');
  meter.append(bar);
  bars.push(bar);
}

// The meter only runs while the key is latched. Every REFRESH ms it picks a new loudness and
// gives each segment its own target inside a falling envelope, so the red segments at the end
// light only on the loudest moments; the segments then ease toward their targets.
const random = gsap.utils.random;
const clamp = gsap.utils.clamp(0.35, 1);
const targets = bars.map(() => 0.06);
const levels = bars.map(() => 0.06);
let loudness = 0.6;
let sinceRefresh = Infinity;
gsap.ticker.add((time, delta) => {
  if (panel.dataset.on !== 'true') return;
  sinceRefresh += delta;
  if (sinceRefresh >= REFRESH) {
    sinceRefresh = 0;
    loudness = clamp(loudness + random(-0.3, 0.3));
    bars.forEach((_, index) => {
      targets[index] = Math.max(0.06, loudness * Math.pow(1 - index / BARS, 0.75) * random(0.6, 1.25));
    });
  }
  bars.forEach((bar, index) => {
    levels[index] += (targets[index] - levels[index]) * 0.16;
    const level = reducedMotion ? Math.max(0.06, 0.7 * (1 - index / BARS)) : levels[index];
    gsap.set(bar, { scaleY: level });
  });
});

gsap.set(key, { boxShadow: RAISED });

key.addEventListener('click', () => {
  const on = panel.dataset.on !== 'true';
  panel.dataset.on = String(on);
  key.setAttribute('aria-pressed', String(on));
  status.textContent = on ? 'On' : 'Standby';
  if (on) {
    gsap.killTweensOf(bars);
    gsap.to(key, { y: TRAVEL, boxShadow: PRESSED, ...(reducedMotion ? { duration: 0 } : PRESS) });
    return;
  }
  gsap.to(key, { y: 0, boxShadow: RAISED, ...(reducedMotion ? { duration: 0 } : RELEASE) });
  gsap.to(bars, { scaleY: 0.06, duration: 0.5, ease: 'power2.out', stagger: { each: 0.02, from: 'end' } });
});
