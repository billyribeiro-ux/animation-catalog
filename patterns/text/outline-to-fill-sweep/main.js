/**
 * Outline to fill sweep: stroked hollow display phrases sit beneath solid-ink clones
 * revealed by a looping diagonal polygon clip-path band that sweeps sequentially across lines.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.8; // full loop duration in seconds across all phrases
const BAND_WIDTH_PCT = 68; // width of the solid filled band as a percentage of line width
const SLANT_PCT = 16; // horizontal offset between top and bottom polygon edges (diagonal slant)
const LINE_STAGGER = 0.25; // normalized phase lag between successive lines
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-phrase]')].map((row) => ({
  fill: row.querySelector('[data-fill]'),
  idx: row.querySelector('[data-idx]'),
}));
const readoutEl = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function clampPct(v) {
  return Math.max(0, Math.min(100, v)).toFixed(2);
}

function render(nowMs) {
  // Start slightly into the loop so frame 0 shows active diagonal slicing immediately
  const elapsed = reduced ? 1.15 : (nowMs - startTime) / 1000 + 0.55;
  const masterPhase = (elapsed % CYCLE_SECONDS) / CYCLE_SECONDS;

  rows.forEach((row, index) => {
    const localPhase = (masterPhase - index * LINE_STAGGER + 1) % 1;
    // Sweep leading edge from -SLANT to 100 + BAND_WIDTH_PCT + SLANT
    const travel = 100 + BAND_WIDTH_PCT + SLANT_PCT * 2;
    const headTop = -SLANT_PCT + localPhase * travel;
    const tailTop = headTop - BAND_WIDTH_PCT;

    const x1 = clampPct(tailTop);
    const x2 = clampPct(headTop);
    const x3 = clampPct(headTop - SLANT_PCT);
    const x4 = clampPct(tailTop - SLANT_PCT);

    row.fill.style.clipPath = `polygon(${x1}% 0%, ${x2}% 0%, ${x3}% 100%, ${x4}% 100%)`;

    const visible = headTop > 4 && tailTop < 96;
    row.idx.classList.toggle('active', visible);
  });

  const pct = Math.round(masterPhase * 100);
  readoutEl.textContent = `BEAM ${String(pct).padStart(3, '0')}% · SLANT ${SLANT_PCT}%`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
