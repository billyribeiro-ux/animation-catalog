/**
 * Upload progress with live file details: tracks overall and per-file progress,
 * streamed byte counters, transfer speed, and completion state in a single GSAP timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 2.6; // seconds for the full batch transfer to complete
const HOLD_DURATION = 1.1; // seconds the completed state holds before restarting
const WARMUP = 0.25; // seconds already elapsed when the page opens
const FILES = [
  { size: 428, start: 0.0, duration: 2.5, peakRate: 38.4 },
  { size: 48, start: 0.0, duration: 1.05, peakRate: 21.6 },
  { size: 136, start: 0.45, duration: 2.0, peakRate: 26.8 },
];
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const totalSize = FILES.reduce((sum, item) => sum + item.size, 0);
const rows = [...document.querySelectorAll('[data-file]')].map((el, index) => ({
  ...FILES[index],
  progress: 0,
  fill: el.querySelector('[data-fill]'),
  pct: el.querySelector('[data-pct]'),
  bytes: el.querySelector('[data-bytes]'),
  status: el.querySelector('[data-status]'),
}));

const overallFill = document.querySelector('[data-overall-fill]');
const overallPct = document.querySelector('[data-overall-pct]');
const overallBadge = document.querySelector('[data-overall-badge]');
const overallLabel = document.querySelector('[data-overall-label]');
const totalBytesEl = document.querySelector('[data-total-bytes]');
const speedEl = document.querySelector('[data-speed]');
const etaEl = document.querySelector('[data-eta]');
const toggleBtn = document.querySelector('[data-toggle]');
const restartBtn = document.querySelector('[data-restart]');

function render() {
  let uploadedTotal = 0;
  let activeRate = 0;
  let completedCount = 0;

  rows.forEach((row) => {
    const p = Math.max(0, Math.min(1, row.progress));
    const uploaded = row.size * p;
    uploadedTotal += uploaded;
    const done = p >= 0.999;
    const active = p > 0.001 && !done;
    if (done) completedCount++;

    const wave = 0.85 + 0.22 * Math.sin(p * Math.PI * 5);
    const rate = active ? row.peakRate * wave : 0;
    activeRate += rate;

    gsap.set(row.fill, { scaleX: p });
    row.fill.classList.toggle('done', done);
    row.pct.textContent = `${Math.round(p * 100)}%`;
    row.pct.classList.toggle('done', done);
    row.bytes.textContent = `${uploaded.toFixed(1)} MB of ${row.size.toFixed(1)} MB`;

    if (done) {
      row.status.textContent = 'Verified · SHA-256';
      row.status.classList.add('done');
    } else if (active) {
      row.status.textContent = `Uploading · ${rate.toFixed(1)} MB/s`;
      row.status.classList.remove('done');
    } else {
      row.status.textContent = 'Queued';
      row.status.classList.remove('done');
    }
  });

  const overall = uploadedTotal / totalSize;
  const allDone = completedCount === rows.length;
  gsap.set(overallFill, { scaleX: overall });
  overallFill.classList.toggle('done', allDone);
  overallPct.textContent = `${Math.round(overall * 100)}%`;
  totalBytesEl.textContent = `${uploadedTotal.toFixed(1)} / ${totalSize.toFixed(1)} MB`;

  if (allDone) {
    overallBadge.textContent = 'Complete · 3 of 3';
    overallBadge.classList.add('done');
    overallLabel.textContent = 'All assets verified and synced';
    speedEl.textContent = '0.0 MB/s';
    etaEl.textContent = 'Done';
  } else {
    const remaining = totalSize - uploadedTotal;
    const secondsLeft = activeRate > 0 ? Math.max(1, Math.ceil(remaining / activeRate)) : 12;
    overallBadge.textContent = `Uploading · ${completedCount} of ${rows.length} done`;
    overallBadge.classList.remove('done');
    overallLabel.textContent = `Streaming ${rows.length - completedCount} active assets`;
    speedEl.textContent = `${activeRate.toFixed(1)} MB/s`;
    etaEl.textContent = `${secondsLeft}s left`;
  }
}

const timeline = gsap.timeline({
  repeat: -1,
  repeatDelay: HOLD_DURATION,
  onUpdate: render,
});

rows.forEach((row) => {
  timeline.fromTo(
    row,
    { progress: 0 },
    {
      progress: 1,
      duration: Math.min(row.duration, CYCLE_DURATION - row.start),
      ease: 'power1.inOut',
      immediateRender: false,
    },
    row.start,
  );
});

timeline.time(WARMUP);
render();

toggleBtn.addEventListener('click', () => {
  const paused = !timeline.paused();
  timeline.paused(paused);
  toggleBtn.textContent = paused ? 'Resume' : 'Pause';
});

restartBtn.addEventListener('click', () => {
  timeline.paused(false);
  toggleBtn.textContent = 'Pause';
  timeline.restart();
});
