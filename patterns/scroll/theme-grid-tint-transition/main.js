/**
 * Background architectural grid re-inking between sections. Every section declares a theme
 * class; an IntersectionObserver watching the viewport's middle band swaps that class on the
 * root, and registered custom properties transition the grid's ink colour and its cell
 * density — the repeating gradients recompute from the interpolated variables every frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND = '-44% 0px -44% 0px'; // viewport band (rootMargin) that decides the active theme
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const hud = document.querySelector('[data-hud-readout]');
const zones = [...document.querySelectorAll('[data-theme]')];
let current = null;

function setTheme(zone) {
  const next = zone.dataset.theme;
  if (next === current) return;
  if (current) root.classList.remove(current);
  root.classList.add(next);
  current = next;
  hud.textContent = zone.dataset.hud;
}

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) setTheme(entry.target);
    }
  },
  { rootMargin: BAND, threshold: 0 }
);
zones.forEach((zone) => watcher.observe(zone));
