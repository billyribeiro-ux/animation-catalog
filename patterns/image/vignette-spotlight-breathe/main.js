/**
 * Soft dark studio vignette gently opens and closes around a centered portrait
 * with warm rim contrast and a subtle exposure breath.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 4.8; // full close -> open -> close period
const MIN_INNER = 16; // tightest inner spotlight radius (%)
const MAX_INNER = 52; // widest inner spotlight radius (%)
const MIN_OUTER = 56; // tightest outer falloff radius (%)
const MAX_OUTER = 92; // widest outer falloff radius (%)
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-img]');
const rim = document.querySelector('[data-rim]');
const vignette = document.querySelector('[data-vignette]');
const fstop = document.querySelector('[data-fstop]');

function render(now) {
  const t = now / 1000;
  const breath = (Math.sin((t / CYCLE_SECONDS) * Math.PI * 2 - Math.PI / 2) + 1) * 0.5;

  const inner = MIN_INNER + (MAX_INNER - MIN_INNER) * breath;
  const outer = MIN_OUTER + (MAX_OUTER - MIN_OUTER) * breath;
  const edgeAlpha = 0.94 - breath * 0.28;

  vignette.style.background = `radial-gradient(circle at 50% 46%, rgba(8, 8, 10, 0) ${inner.toFixed(1)}%, rgba(8, 8, 10, ${edgeAlpha.toFixed(2)}) ${outer.toFixed(1)}%)`;

  rim.style.background = `radial-gradient(circle at 50% 44%, rgba(255, 198, 132, ${(0.08 + breath * 0.22).toFixed(2)}) 0%, rgba(255, 150, 80, ${(0.04 + breath * 0.1).toFixed(2)}) 42%, transparent 72%)`;

  const contrast = 1.04 + breath * 0.14;
  const brightness = 0.86 + breath * 0.2;
  img.style.filter = `contrast(${contrast.toFixed(2)}) brightness(${brightness.toFixed(2)})`;

  const aperture = (5.6 - breath * 4.2).toFixed(1);
  fstop.textContent = `f/${aperture} · 3200K`;
}

render(0);

function loop(now) {
  render(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
