/**
 * Expandable search pill: clicking the compact pill focuses the input, expands the bar smoothly
 * into a full command field, reveals staggered suggestion chips, and filters ranked results live
 * on every keystroke.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_WIDTH = 236; // px resting width of the compact search pill
const EXPANDED_WIDTH = 640; // px width when expanded into the full search bar
const EXPAND_DURATION = 0.68; // seconds for the pill width and tray reveal
const CHIP_STAGGER = 0.05; // seconds between suggestion chips springing into view
// ---------------------------------------------------------------------------------------------

const ITEMS = [
  { label: 'Deploy Edge Worker', path: 'cli / deploy --edge', tag: 'Runtime', keywords: 'deploy edge worker production' },
  { label: 'Deploy Preview Branch', path: 'cli / deploy --preview', tag: 'CI/CD', keywords: 'deploy preview branch staging' },
  { label: 'Edge Cache Rules', path: 'docs / edge / caching', tag: 'Guide', keywords: 'edge cache cdn headers' },
  { label: 'Deployment Rollback', path: 'cli / rollback --latest', tag: 'Safety', keywords: 'deploy rollback snapshot' },
  { label: 'Environment Secrets', path: 'settings / vault / env', tag: 'Security', keywords: 'secrets env keys tokens' },
  { label: 'Live Telemetry Stream', path: 'observability / logs', tag: 'Metrics', keywords: 'logs metrics telemetry traces' },
];

const pill = document.querySelector('[data-pill]');
const input = document.querySelector('[data-search-input]');
const kbd = document.querySelector('[data-kbd]');
const tray = document.querySelector('[data-tray]');
const chipsWrap = document.querySelector('[data-chips]');
const resultsWrap = document.querySelector('[data-results]');
const countEl = document.querySelector('[data-count]');

let isOpen = false;

const chipEls = ITEMS.map((item) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = item.label;
  button.addEventListener('click', () => {
    input.value = item.label.toLowerCase();
    renderFilter(input.value);
    input.focus();
  });
  chipsWrap.appendChild(button);
  return button;
});

function renderFilter(rawQuery) {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];

  ITEMS.forEach((item, index) => {
    const haystack = `${item.label} ${item.path} ${item.keywords}`.toLowerCase();
    const isMatch = tokens.length === 0 || tokens.every((tok) => haystack.includes(tok));
    const chip = chipEls[index];
    chip.classList.toggle('is-match', tokens.length > 0 && isMatch);
    chip.classList.toggle('is-dim', tokens.length > 0 && !isMatch);
    if (isMatch) matches.push(item);
  });

  countEl.textContent =
    tokens.length === 0
      ? `${ITEMS.length} commands ready`
      : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'} for "${rawQuery.trim()}"`;

  const visible = matches.slice(0, 3);
  resultsWrap.innerHTML = visible
    .map(
      (item, idx) => `
      <div class="result-row ${idx === 0 && tokens.length > 0 ? 'is-top' : ''}">
        <div>
          <div class="result-title">${item.label}</div>
          <div class="result-path">${item.path}</div>
        </div>
        <span class="result-tag">${item.tag}</span>
      </div>
    `
    )
    .join('');

  gsap.fromTo(
    resultsWrap.children,
    { y: 6, opacity: 0.45 },
    { y: 0, opacity: 1, duration: 0.28, stagger: 0.04, ease: 'power2.out', overwrite: 'auto' }
  );
}

function openSearch() {
  if (isOpen) return;
  isOpen = true;
  pill.classList.add('is-open');
  tray.classList.add('is-open');
  input.placeholder = 'Try "deploy edge" or filter commands…';
  kbd.textContent = 'ESC';

  const targetWidth = Math.min(EXPANDED_WIDTH, window.innerWidth * 0.92);
  gsap.to(pill, { width: targetWidth, duration: EXPAND_DURATION, ease: 'expo.out', overwrite: 'auto' });
  gsap.to(tray, { opacity: 1, y: 0, scale: 1, duration: 0.52, delay: 0.08, ease: 'power3.out', overwrite: 'auto' });
  gsap.fromTo(
    chipEls,
    { y: 8, opacity: 0, scale: 0.92 },
    { y: 0, opacity: 1, scale: 1, duration: 0.42, stagger: CHIP_STAGGER, delay: 0.14, ease: 'back.out(1.4)', overwrite: 'auto' }
  );
}

function closeSearch() {
  if (!isOpen) return;
  isOpen = false;
  pill.classList.remove('is-open');
  tray.classList.remove('is-open');
  input.placeholder = 'Search docs…';
  kbd.textContent = '⌘K';

  gsap.to(pill, { width: COLLAPSED_WIDTH, duration: 0.5, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(tray, { opacity: 0, y: -10, scale: 0.97, duration: 0.32, ease: 'power2.in', overwrite: 'auto' });
}

input.addEventListener('focus', openSearch);
input.addEventListener('input', () => renderFilter(input.value));
input.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    input.value = '';
    renderFilter('');
    input.blur();
    closeSearch();
  }
});

document.addEventListener('pointerdown', (event) => {
  if (isOpen && !pill.contains(event.target) && !tray.contains(event.target)) {
    closeSearch();
  }
});

renderFilter('');
