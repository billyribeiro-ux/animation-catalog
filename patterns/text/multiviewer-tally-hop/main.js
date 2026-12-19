/**
 * Multiviewer tally hop. Nine monitor boxes carry one wordmark in nine typographic
 * treatments. A red tally frame parks in a cue slot, launches, and hops box to box on an
 * automated rundown with motion-trail ghosts; the box under it goes live while the rest stay
 * dim. The whole rundown is a pure function of one clock, so it loops and seeks cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T_LAUNCH = 2.05; // seconds of standby before the tally leaves the cue slot
const HOP0 = 0.8; // seconds the first, longer hop from the slot takes
const HOP = 0.7; // seconds a hop between boxes takes
const DWELL = 1.5; // seconds a box stays live
const RETURN = 0.6; // seconds the trip back to the slot takes
const TAIL = 1.0; // seconds of dim hold after sign-off, then the loop restarts
// ---------------------------------------------------------------------------------------------

const liveStart = (k) => T_LAUNCH + HOP0 + (k - 1) * (HOP + DWELL);
const LOOP = liveStart(9) + DWELL + RETURN + TAIL;

const rig = document.querySelector('[data-rig]');
const mons = [...document.querySelectorAll('.mon')];
const slot = document.querySelector('[data-slot]');
const tally = document.querySelector('[data-tally]');
const cue = tally.querySelector('.cue');
const ghosts = [...document.querySelectorAll('.ghost')];
const stateChip = document.querySelector('[data-state-chip]');
const stateEl = document.querySelector('[data-state]');
const shotEl = document.querySelector('[data-shot]');

let P = []; // P[0] is the cue slot, P[1..9] the nine boxes
let t0 = 0;
let lastNow = 0;

function layout() {
  const rr = rig.getBoundingClientRect();
  const cells = mons.map((m) => {
    const r = m.getBoundingClientRect();
    return { x: r.left - rr.left, y: r.top - rr.top, w: r.width, h: r.height };
  });
  slot.style.height = cells[0].h + 'px';
  // Measure the slot only after it has been sized, so the dock position is exact.
  const sr = slot.getBoundingClientRect();
  P = [
    { x: sr.left - rr.left, y: sr.top - rr.top, w: cells[0].w, h: cells[0].h },
    ...cells,
  ];
  rig.style.setProperty('--mk', (cells[0].w * 0.155).toFixed(1) + 'px');
  for (const el of [tally, ...ghosts]) {
    el.style.width = cells[0].w + 'px';
    el.style.height = cells[0].h + 'px';
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - ((-2 * u + 2) ** 3) / 2);

function phase(t) {
  if (t < T_LAUNCH) return { mode: 'dock' };
  for (let k = 1; k <= 9; k++) {
    const ls = liveStart(k);
    const hd = k === 1 ? HOP0 : HOP;
    if (t < ls) return { mode: 'travel', from: k - 1, to: k, u: (t - (ls - hd)) / hd };
    if (t < ls + DWELL) return { mode: 'live', k };
  }
  const r0 = liveStart(9) + DWELL;
  if (t < r0 + RETURN) return { mode: 'travel', from: 9, to: 0, u: (t - r0) / RETURN };
  return { mode: 'dock' };
}

function place(el, a, b, u) {
  const x = a.x + (b.x - a.x) * u;
  const y = a.y + (b.y - a.y) * u;
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

function render(now) {
  lastNow = now;
  const t = ((now - t0) / 1000) % LOOP;
  const ph = phase(t);
  let liveIdx = -1;
  if (ph.mode === 'travel') {
    place(tally, P[ph.from], P[ph.to], ease(clamp01(ph.u)));
    cue.textContent = ph.to === 0 ? 'RTB' : `CUE ${String(ph.to).padStart(2, '0')}`;
    cue.style.opacity = '1';
    tally.style.opacity = '1';
  } else {
    // Docked or live: the frame parks in the cue slot, or stays wrapped around the box it
    // put live for the whole dwell.
    const at = ph.mode === 'live' ? P[ph.k] : P[0];
    place(tally, at, at, 0);
    cue.style.opacity = '0';
    tally.style.opacity = ph.mode === 'dock' ? (0.8 + 0.2 * Math.sin(t * 5)).toFixed(3) : '1';
    if (ph.mode === 'live') liveIdx = ph.k - 1;
  }
  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    if (ph.mode === 'travel') {
      const u = clamp01(ph.u - 0.12 * (i + 1));
      place(g, P[ph.from], P[ph.to], ease(u));
      g.style.opacity = (0.5 * (1 - (i + 1) * 0.3) * (u > 0 ? 1 : 0)).toFixed(3);
    } else {
      g.style.opacity = '0';
    }
  }
  mons.forEach((m, i) => m.classList.toggle('live', i === liveIdx));
  rig.classList.toggle('haslive', liveIdx >= 0);
  const state = ph.mode === 'live' ? 'LIVE' : ph.mode === 'travel' ? 'CUE' : 'STANDBY';
  stateEl.textContent = state;
  stateChip.classList.toggle('alert', state === 'LIVE');
  stateChip.classList.toggle('warn', state === 'CUE');
  const shot = ph.mode === 'live' ? ph.k : ph.mode === 'travel' && ph.to > 0 ? ph.to : 0;
  shotEl.textContent = `${String(shot).padStart(2, '0')}/09`;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.fonts.ready.then(() => {
  layout();
  if (reduced) {
    t0 = performance.now() - (T_LAUNCH + HOP0 + 0.4);
    render(performance.now());
    return;
  }
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});

new ResizeObserver(() => {
  layout();
  if (t0) render(lastNow || performance.now());
}).observe(rig);
