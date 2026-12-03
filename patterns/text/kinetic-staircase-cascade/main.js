/**
 * Kinetic staircase cascade: repeated copies of a display word step diagonally downward while
 * a traveling wave sweeps through the stack, pulsing opacity, variable font weight and stroke fill.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'ALTITUDE';
const STEPS = 7; // number of stacked staircase copies
const STEP_X = 6.2; // horizontal step per rung (vw)
const STEP_Y = 7.4; // vertical step per rung (vh)
const PERIOD = 3.2; // seconds per full wave cycle
const WAVE_SPREAD = 1.15; // width of the Gaussian pulse in rungs
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-staircase]');
const crestLabel = document.querySelector('[data-crest]');

const rungs = Array.from({ length: STEPS }, (_, index) => {
  const row = document.createElement('div');
  row.className = 'rung';
  row.setAttribute('aria-hidden', index === 0 ? 'false' : 'true');

  const num = document.createElement('span');
  num.className = 'rung-index';
  num.textContent = String(index + 1).padStart(2, '0');

  const word = document.createElement('span');
  word.className = 'rung-word';
  word.textContent = WORD;

  row.append(num, word);
  stage.appendChild(row);

  return { row, num, word, index };
});

const origin = performance.now();

function render(nowMs) {
  const t = ((nowMs - origin) / 1000) / PERIOD;
  const phase = (t % 1) * (STEPS + 2) - 1; // sweeps smoothly from -1 to STEPS + 1
  const mid = (STEPS - 1) / 2;

  let peakIndex = 0;
  let peakEnergy = -1;

  for (let i = 0; i < STEPS; i++) {
    const rung = rungs[i];
    // Wrap distance cleanly across the staircase period so the pulse loops seamlessly.
    const rawDist = i - phase;
    const altDist = rawDist > (STEPS + 2) / 2 ? rawDist - (STEPS + 2) : rawDist < -(STEPS + 2) / 2 ? rawDist + (STEPS + 2) : rawDist;
    const energy = Math.exp(-((altDist / WAVE_SPREAD) ** 2));

    if (energy > peakEnergy) {
      peakEnergy = energy;
      peakIndex = i;
    }

    const weight = Math.round(240 + energy * 640);
    const width = Math.round(98 + energy * 22);
    const opacity = 0.18 + energy * 0.82;
    const strokeW = (1.1 + energy * 1.9).toFixed(2);
    const fillAlpha = Math.max(0, (energy - 0.35) / 0.65);

    const xVw = i * STEP_X + energy * 1.6;
    const yVh = (i - mid) * STEP_Y;

    rung.row.style.transform = `translate3d(${xVw.toFixed(2)}vw, calc(-50% + ${yVh.toFixed(2)}vh), 0)`;
    rung.row.style.opacity = opacity.toFixed(3);
    rung.word.style.fontVariationSettings = `'wght' ${weight}, 'wdth' ${width}`;
    rung.word.style.webkitTextStroke = `${strokeW}px ${energy > 0.72 ? '#c83e1b' : '#14120f'}`;
    rung.word.style.color =
      energy > 0.72
        ? `rgba(200, 62, 27, ${fillAlpha.toFixed(3)})`
        : `rgba(20, 18, 15, ${(fillAlpha * 0.85).toFixed(3)})`;
    rung.num.style.color = energy > 0.65 ? '#c83e1b' : '#8c8476';
  }

  crestLabel.textContent = `CREST · RUNG ${String(peakIndex + 1).padStart(2, '0')}`;
  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
