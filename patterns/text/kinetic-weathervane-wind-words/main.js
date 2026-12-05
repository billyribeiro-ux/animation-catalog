/**
 * Weathervane wind words. Each word is a plate mounted on a pivot; the wind heading wanders
 * and periodic gust fronts sweep the row left to right, jumping the target heading as they
 * pass. Every plate is a damped spring chasing its local target, so the row swings with
 * overshoot, settles, and keeps hunting between gusts. Integrated in fixed sub-steps so the
 * motion stays identical at any frame rate.
 */
// --- Tunables ---------------------------------------------------------------------------------
const GUST_EVERY = 3.4;  // seconds between gust fronts
const FIRST_GUST = 1.2;  // seconds before the first front arrives
const GUST_WIDTH = 0.45; // seconds; width of one front's bell curve
const LAG = 0.16;        // seconds each plate lags the one before it (the sweep)
const SPRING_K = 70;     // plate spring stiffness
const DAMP_ZETA = 0.24;  // damping ratio; below 0.35 gives a visible overshoot
const WANDER = 24;       // degrees of slow heading wander either side of the mean
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const plates = [...document.querySelectorAll('.plate')];
const readout = document.querySelector('[data-readout]');
const streaks = [...document.querySelectorAll('[data-streak]')];
const state = plates.map(() => ({ a: 0, v: 0 }));

const STEP = 1 / 240;

// Sum of the active gust fronts: a signed heading jump whose bell curve rises and falls.
function gustField(t) {
  let delta = 0;
  let envSum = 0;
  const k0 = Math.floor((t - FIRST_GUST) / GUST_EVERY);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    if (k < 0) continue;
    const at = FIRST_GUST + k * GUST_EVERY;
    const env = Math.exp(-(((t - at) / GUST_WIDTH) ** 2));
    const amp = (k % 2 === 0 ? 1 : -1) * (64 + 26 * (((k * 7) % 5) / 5));
    delta += amp * env;
    envSum += env;
  }
  return { delta, envSum };
}

function render(nowSec, dt) {
  const steps = Math.max(1, Math.min(48, Math.ceil(dt / STEP)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const t = nowSec - dt + (s + 1) * h;
    const theta = WANDER * Math.sin(t * 0.5) + 26 * Math.sin(t * 0.21 + 2);
    const c = 2 * DAMP_ZETA * Math.sqrt(SPRING_K);
    plates.forEach((plate, i) => {
      const { delta } = gustField(t - i * LAG);
      const target = theta + delta + 6 * Math.sin(t * 2.1 + i * 1.3);
      const st = state[i];
      st.v += (SPRING_K * (target - st.a) - c * st.v) * h;
      st.a += st.v * h;
    });
  }
  plates.forEach((plate, i) => {
    const a = state[i].a;
    const foreshorten = 0.62 + 0.38 * Math.cos((a * Math.PI) / 180);
    plate.style.transform = 'rotate(' + a.toFixed(2) + 'deg) scaleX(' + foreshorten.toFixed(3) + ')';
  });

  const now = gustField(nowSec);
  const deg = Math.round(WANDER * Math.sin(nowSec * 0.5) + 26 * Math.sin(nowSec * 0.21 + 2) + now.delta);
  const speed = Math.round(12 + now.envSum * 30 + 6 * Math.sin(nowSec * 0.5));
  readout.textContent =
    'WIND ' + String(((deg % 360) + 360) % 360).padStart(3, '0') + '° · ' + String(speed).padStart(2, '0') + ' KM/H';

  const span = hero.clientWidth + 260;
  streaks.forEach((streak, i) => {
    const x = ((nowSec * 420 + i * 460) % span) - 260;
    streak.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    streak.style.opacity = Math.min(0.55, now.envSum * 0.55).toFixed(3);
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (dt > 0) render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
