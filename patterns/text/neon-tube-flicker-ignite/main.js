/**
 * Neon tube flicker ignite: thin-stroke neon lettering warms up tube-by-tube with deterministic
 * high-frequency ballast sputter, inner filament glow and reactive ambient wall bloom.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'NOCTURNE';
const CYCLE = 7.4; // total seconds for ignite, steady glow and cool-down
const TUBE_STAGGER = 0.42; // seconds between each letter starting ignition
const WARMUP_DURATION = 0.85; // seconds each tube flickers before locking on
const HOLD_END = 6.1; // seconds into cycle when tubes begin powering down
const WARMUP = 0.65; // seconds already elapsed on page load
// ---------------------------------------------------------------------------------------------

const wordEl = document.querySelector('[data-word]');
const pipsEl = document.querySelector('[data-pips]');
const wallEl = document.querySelector('[data-wall]');
const lampEl = document.querySelector('[data-lamp]');
const voltageEl = document.querySelector('[data-voltage]');
const statusEl = document.querySelector('[data-status]');

const tubes = [...WORD].map((char, index) => {
  const tube = document.createElement('span');
  tube.className = 'tube';
  tube.setAttribute('aria-hidden', 'true');

  const glass = document.createElement('span');
  glass.className = 'tube-glass';
  glass.textContent = char;

  const glow = document.createElement('span');
  glow.className = 'tube-glow';
  glow.textContent = char;

  const core = document.createElement('span');
  core.className = 'tube-core';
  core.textContent = char;

  tube.append(glass, glow, core);
  wordEl.appendChild(tube);

  const pip = document.createElement('span');
  pip.className = 'pip';
  pipsEl.appendChild(pip);

  return {
    glow,
    core,
    pip,
    start: 0.25 + index * TUBE_STAGGER,
    seed: (index + 1) * 19.73,
  };
});

// Deterministic flicker curve for a tube warming up between 0 and 1.
function tubeIntensity(t, tube) {
  if (t < tube.start) return 0;

  if (t > HOLD_END) {
    const off = (t - HOLD_END) / (CYCLE - HOLD_END);
    const tail = Math.max(0, 1 - off * 1.35);
    const sputter = off < 0.45 && Math.sin(t * 58 + tube.seed) > 0.55 ? 0.35 : 1;
    return tail * tail * sputter;
  }

  const local = (t - tube.start) / WARMUP_DURATION;
  if (local < 1) {
    // Staccato strikes during warm-up that grow denser and brighter toward lock-on.
    const strike1 = local > 0.08 && local < 0.16 ? 0.52 : 0;
    const strike2 = local > 0.29 && local < 0.39 ? 0.85 : 0;
    const strike3 = local > 0.52 && local < 0.64 ? 0.72 : 0;
    const buzz = Math.sin(local * 42 + tube.seed) * 0.5 + 0.5;
    const ramp = local > 0.68 ? 0.45 + 0.55 * ((local - 0.68) / 0.32) * (0.65 + 0.35 * buzz) : 0;
    return Math.min(1, Math.max(strike1, strike2, strike3, ramp));
  }

  // Steady lit state with subtle 60Hz-style transformer hum and rare micro-dip.
  const hum = 0.94 + 0.06 * Math.sin(t * 17 + tube.seed);
  const dip = Math.sin(t * 3.7 + tube.seed) > 0.975 ? 0.78 : 1;
  return hum * dip;
}

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const t = elapsed % CYCLE;

  let total = 0;
  let litCount = 0;

  for (let i = 0; i < tubes.length; i++) {
    const tube = tubes[i];
    const level = tubeIntensity(t, tube);
    total += level;
    if (level > 0.45) litCount++;

    tube.core.style.opacity = level.toFixed(3);
    tube.glow.style.opacity = (level * 0.92).toFixed(3);
    tube.pip.style.background =
      level > 0.15
        ? `rgba(255, 78, 152, ${(0.25 + level * 0.75).toFixed(2)})`
        : 'rgba(120, 114, 148, 0.25)';
    tube.pip.style.boxShadow = level > 0.45 ? '0 0 10px rgba(255, 69, 147, 0.8)' : 'none';
  }

  const avg = total / tubes.length;
  wallEl.style.opacity = (0.08 + avg * 0.92).toFixed(3);
  lampEl.style.opacity = (0.3 + avg * 0.7).toFixed(3);
  voltageEl.textContent = `${String(Math.round(avg * 240)).padStart(3, '0')}V`;
  statusEl.textContent =
    t > HOLD_END
      ? 'COOLING DOWN'
      : litCount === tubes.length
        ? 'LOCKED · 8 / 8'
        : `IGNITING ${litCount} / ${tubes.length}`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
