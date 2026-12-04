/**
 * Skeleton shimmer swap. Six grid cells hold shimmering skeleton placeholders; the shimmer is
 * a CSS highlight sweeping forever under each block. Clicking Refresh crossfades each cell:
 * the skeleton fades and settles while the crisp loaded card rises into the exact same
 * layout, cell by cell. Clicking again returns to skeletons and reloads automatically, so
 * the swap can be watched on loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = 0.85; // seconds one cell takes to crossfade
const STAGGER = 0.12; // seconds between successive cells
const RELOAD_DELAY = 1.7; // seconds the skeletons shimmer again before auto-loading
// ---------------------------------------------------------------------------------------------

const refreshBtn = document.querySelector('[data-refresh]');
const refreshLabel = refreshBtn.querySelector('[data-refresh-label]');
const cells = gsap.utils.toArray('.cell');
let loaded = false;
let autoTimer = null;

function load() {
  loaded = true;
  if (autoTimer) {
    clearTimeout(autoTimer);
    autoTimer = null;
  }
  refreshBtn.classList.remove('busy');
  refreshLabel.textContent = 'Refresh edition';
  cells.forEach((cell, index) => {
    const skel = cell.querySelector('[data-skel]');
    const real = cell.querySelector('[data-real]');
    gsap.killTweensOf([skel, real]);
    gsap.to(skel, { autoAlpha: 0, scale: 0.985, duration: SWAP * 0.8, ease: 'power2.inOut', delay: index * STAGGER });
    gsap.fromTo(real, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: SWAP, ease: 'power3.out', delay: index * STAGGER + 0.08 });
  });
}

function toSkeletons() {
  loaded = false;
  refreshBtn.classList.add('busy');
  refreshLabel.textContent = 'Fetching edition…';
  cells.forEach((cell, index) => {
    const skel = cell.querySelector('[data-skel]');
    const real = cell.querySelector('[data-real]');
    gsap.killTweensOf([skel, real]);
    gsap.to(real, { autoAlpha: 0, duration: 0.35, ease: 'power2.in', delay: index * 0.05 });
    gsap.fromTo(skel, { autoAlpha: 0, scale: 1.01 }, { autoAlpha: 1, scale: 1, duration: 0.55, ease: 'power2.out', delay: 0.1 + index * 0.05 });
  });
  autoTimer = setTimeout(load, RELOAD_DELAY * 1000);
}

refreshBtn.addEventListener('click', () => {
  if (loaded) toSkeletons();
  else load();
});
