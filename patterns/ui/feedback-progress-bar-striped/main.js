/**
 * Determinate striped progress bar. A deployment runs 0–100% through three phases; the
 * barber-pole sheen animates the whole time, the percentage, ETA and phase readouts tick
 * live, and log lines land as phases complete. The cycle holds on "Live", empties and
 * starts the next deploy, alternating production and preview targets.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = [ // [from %, to %, seconds] — per-phase progress intervals
  [0, 38, 2.3],
  [38, 81, 2.5],
  [81, 100, 1.6],
];
const RUN = 6.4;   // seconds 0–100% takes (sum of the segments)
const HOLD = 2.2;  // seconds the finished deploy stays on screen
const RESET = 0.4; // seconds the bar takes to empty for the next deploy
// ---------------------------------------------------------------------------------------------

const PHASES = ['Installing dependencies', 'Building bundle', 'Uploading to the edge'];
const MARKS = [
  { at: 0.05, cls: 'dim', text: 'forge deploy — building plan, 3 steps' },
  { at: 2.32, cls: 'ok', text: 'resolved 214 packages in 2.3s' },
  { at: 4.82, cls: 'ok', text: 'bundle built — 1.9 MB in 2.5s' },
  { at: 6.3, cls: 'warn', text: 'uploading to 12 edge regions' },
];

const fill = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const etaEl = document.querySelector('[data-eta]');
const phaseEl = document.querySelector('[data-phase]');
const taskEl = document.querySelector('[data-task]');
const logEl = document.querySelector('[data-log]');
const chipEl = document.querySelector('[data-chip]');
const chipText = document.querySelector('[data-chiptext]');

let state = 'run'; // run | hold | reset
let t0 = performance.now();
let fired = 0;
let deploys = 1;

const addLine = (cls, text) => {
  const li = document.createElement('li');
  li.className = cls;
  li.textContent = text;
  logEl.appendChild(li);
  while (logEl.children.length > 5) logEl.removeChild(logEl.firstChild);
};

const progressAt = (t) => {
  let elapsed = 0;
  for (const [from, to, seconds] of SEGMENTS) {
    if (t < elapsed + seconds) return from + ((t - elapsed) / seconds) * (to - from);
    elapsed += seconds;
  }
  return 100;
};

addLine('dim', `deploy #${deploys} · production`);

function frame(now) {
  const t = (now - t0) / 1000;
  let p = 0;

  if (state === 'run') {
    p = progressAt(Math.min(t, RUN));
    while (fired < MARKS.length && t >= MARKS[fired].at) {
      const mark = MARKS[fired++];
      addLine(mark.cls, mark.text);
    }
    let acc = 0;
    let segIndex = SEGMENTS.length - 1;
    for (let i = 0; i < SEGMENTS.length; i++) {
      if (t < acc + SEGMENTS[i][2]) {
        segIndex = i;
        break;
      }
      acc += SEGMENTS[i][2];
    }
    phaseEl.textContent = PHASES[segIndex];
    taskEl.textContent = `step ${segIndex + 1} of ${SEGMENTS.length}`;
    etaEl.textContent = `~${Math.max(1, Math.ceil(RUN - t))}s`;
    if (t >= RUN) {
      state = 'hold';
      t0 = now;
      chipEl.classList.add('live');
      chipText.textContent = 'Live';
      phaseEl.textContent = 'Deployed — all checks passed';
      etaEl.textContent = 'done';
      pctEl.textContent = '100%';
      taskEl.textContent = `${SEGMENTS.length} of ${SEGMENTS.length}`;
      addLine('live', 'live on 12 regions — production');
    }
  } else if (state === 'hold') {
    p = 100;
    if (t >= HOLD) {
      state = 'reset';
      t0 = now;
      chipEl.classList.remove('live');
      chipText.textContent = 'Running';
      deploys += 1;
      addLine('dim', `deploy #${deploys} · ${deploys % 2 ? 'production' : 'preview'}`);
      fired = 0;
    }
  } else {
    const e = Math.min(1, t / RESET);
    p = 100 * (1 - e);
    phaseEl.textContent = 'Preparing next deploy';
    etaEl.textContent = '—';
    taskEl.textContent = '—';
    if (e >= 1) {
      state = 'run';
      t0 = now;
    }
  }

  fill.style.clipPath = `inset(0 ${(100 - p).toFixed(2)}% 0 0)`;
  pctEl.textContent = `${Math.round(p)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
