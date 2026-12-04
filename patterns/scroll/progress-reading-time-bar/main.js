/**
 * Reading-time countdown header.
 *
 * The article's word count is measured once and converted to a total reading time at an
 * average pace. On every frame the scroll fraction of the document drives the seconds
 * remaining — printed as tabular mm:ss in a sticky header — and the same fraction sweeps a
 * thin fill line under the header, so distance and time always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WPM = 220; // estimated reading pace, words per minute
// ---------------------------------------------------------------------------------------------

const article = document.querySelector('[data-article]');
const clock = document.querySelector('[data-clock]');
const total = document.querySelector('[data-total]');
const fill = document.querySelector('[data-fill]');

let totalSeconds = 0;
let lastText = '';

const pad = (n) => String(n).padStart(2, '0');

function measure() {
  const words = article.textContent.trim().split(/\s+/).length;
  totalSeconds = Math.max(1, Math.round((words / WPM) * 60));
  total.textContent = String(Math.max(1, Math.round(totalSeconds / 60)));
}

function frame() {
  if (totalSeconds > 0) {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
    const left = Math.max(0, Math.round(totalSeconds * (1 - p)));
    const text = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
    if (text !== lastText) {
      lastText = text;
      clock.textContent = text;
    }
    fill.style.transform = `scaleX(${p})`;
  }
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  measure();
  clock.textContent = `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`;
});
measure();
requestAnimationFrame(frame);
