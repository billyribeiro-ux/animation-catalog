/**
 * Vertical slot odometer: each digit rolls independently inside its own clipped vertical
 * reel strip with staggered column timing and springy back-out overshoot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 2.4; // seconds per metric snapshot transition
const ROLL_DURATION = 1.45; // seconds for a single digit reel to complete its roll
const DIGIT_STAGGER = 0.1; // seconds of stagger between consecutive digit reels
const OVERSHOOT = 1.65; // back-out overshoot factor for mechanical reel settle
const SNAPSHOTS = [
  { primary: '$842,915', nodes: '1,482', ops: '28,450', latency: '14.8', delta: '+14.8% QTD' },
  { primary: '$917,462', nodes: '1,639', ops: '34,910', latency: '12.3', delta: '+18.2% QTD' },
  { primary: '$658,309', nodes: '1,294', ops: '22,780', latency: '16.1', delta: '+11.4% QTD' },
  { primary: '$794,580', nodes: '1,547', ops: '31,125', latency: '13.5', delta: '+16.0% QTD' },
];
// ---------------------------------------------------------------------------------------------

const epochEl = document.querySelector('[data-epoch]');
const deltaEl = document.querySelector('[data-delta]');
const overshootEl = document.querySelector('[data-overshoot]');
overshootEl.textContent = `${OVERSHOOT.toFixed(2)}×`;

function easeOutBack(x, s) {
  const t = Math.max(0, Math.min(1, x));
  const inv = t - 1;
  return 1 + (s + 1) * inv * inv * inv + s * inv * inv;
}

function buildOdometer(container, template, slotEm) {
  container.textContent = '';
  const reels = [];
  let digitOrder = 0;

  [...template].forEach((ch) => {
    if (ch >= '0' && ch <= '9') {
      const win = document.createElement('span');
      win.className = 'reel-window';
      const strip = document.createElement('span');
      strip.className = 'reel-strip';
      // Repeat 0-9 three times so any forward roll + overshoot stays safely inside strip
      for (let rep = 0; rep < 3; rep++) {
        for (let d = 0; d <= 9; d++) {
          const item = document.createElement('span');
          item.className = 'reel-digit';
          item.textContent = String(d);
          strip.appendChild(item);
        }
      }
      win.appendChild(strip);
      container.appendChild(win);
      reels.push({ strip, slotEm, order: digitOrder });
      digitOrder++;
    } else {
      const sep = document.createElement('span');
      sep.className = ch === '$' ? 'odo-prefix' : 'odo-sep';
      sep.textContent = ch;
      container.appendChild(sep);
    }
  });
  return reels;
}

const groups = [
  { key: 'primary', reels: buildOdometer(document.querySelector('[data-odo="primary"]'), SNAPSHOTS[0].primary, 1.08), offset: 0 },
  { key: 'nodes', reels: buildOdometer(document.querySelector('[data-odo="nodes"]'), SNAPSHOTS[0].nodes, 1.12), offset: 0.14 },
  { key: 'ops', reels: buildOdometer(document.querySelector('[data-odo="ops"]'), SNAPSHOTS[0].ops, 1.12), offset: 0.24 },
  { key: 'latency', reels: buildOdometer(document.querySelector('[data-odo="latency"]'), SNAPSHOTS[0].latency, 1.12), offset: 0.34 },
];

function extractDigits(str) {
  return [...str].filter((c) => c >= '0' && c <= '9').map(Number);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  // Offset slightly so frame 0 catches digits actively rolling mid-aperture
  const elapsed = reduced ? 1.9 : (nowMs - startTime) / 1000 + 0.45;
  const cycleIdx = Math.floor(elapsed / CYCLE_SECONDS);
  const localT = elapsed - cycleIdx * CYCLE_SECONDS;

  const fromSnap = SNAPSHOTS[cycleIdx % SNAPSHOTS.length];
  const toSnap = SNAPSHOTS[(cycleIdx + 1) % SNAPSHOTS.length];
  const snapNum = ((cycleIdx + 1) % SNAPSHOTS.length) + 1;

  epochEl.textContent = `SNAPSHOT 0${snapNum} / 0${SNAPSHOTS.length}`;
  deltaEl.textContent = toSnap.delta;

  groups.forEach((group) => {
    const fromDigits = extractDigits(fromSnap[group.key]);
    const toDigits = extractDigits(toSnap[group.key]);
    const count = group.reels.length;

    for (let i = 0; i < count; i++) {
      const reel = group.reels[i];
      const startD = fromDigits[i];
      const endD = toDigits[i];
      // Always advance forward by at least 10 + delta so every reel performs a crisp vertical roll
      const delta = (endD - startD + 10) % 10;
      const targetPos = startD + (delta === 0 ? 10 : delta + (i % 2 === 0 ? 10 : 0));

      const delay = group.offset + (count - 1 - i) * DIGIT_STAGGER;
      const rawP = (localT - delay) / ROLL_DURATION;
      const eased = rawP <= 0 ? 0 : rawP >= 1 ? 1 : easeOutBack(rawP, OVERSHOOT);
      const pos = startD + (targetPos - startD) * eased;

      reel.strip.style.transform = `translate3d(0, ${(-pos * reel.slotEm).toFixed(4)}em, 0)`;
    }
  });

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
