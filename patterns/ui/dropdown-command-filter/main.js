/**
 * Dropdown Command Filter.
 * Filters dropdown command items live on every keystroke using GSAP Flip so surviving items
 * glide smoothly into their new positions, matched substrings highlight inline, and the
 * dropdown container animates smoothly to its updated height.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FILTER_DURATION = 0.36; // seconds for items to reflow and height to adapt per keystroke
const CHAR_INTERVAL = 215; // ms between simulated keystrokes when clicking a suggested query chip
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-filter-input]');
const wrap = document.querySelector('[data-results-wrap]');
const items = [...document.querySelectorAll('[data-cmd]')];
const emptyEl = document.querySelector('[data-empty]');
const countEl = document.querySelector('[data-match-count]');
const footEl = document.querySelector('[data-status-foot]');
const chips = [...document.querySelectorAll('[data-sample-query]')];

let typeTimer = null;

function highlightText(label, query) {
  if (!query) return label;
  const idx = label.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return label;
  const before = label.slice(0, idx);
  const match = label.slice(idx, idx + query.length);
  const after = label.slice(idx + query.length);
  return `${before}<mark>${match}</mark>${after}`;
}

function applyFilter(rawQuery, animate = true) {
  const query = rawQuery.trim().toLowerCase();
  const prevHeight = wrap.offsetHeight;
  const state = animate ? Flip.getState(items) : null;

  let matched = 0;
  items.forEach((item) => {
    const label = item.dataset.cmd;
    const isMatch = !query || label.toLowerCase().includes(query);
    item.classList.toggle('is-hidden', !isMatch);
    item.classList.toggle('is-first', isMatch && matched === 0);
    const titleEl = item.querySelector('[data-cmd-title]');
    titleEl.innerHTML = highlightText(label, query);
    if (isMatch) matched++;
  });

  emptyEl.classList.toggle('is-visible', matched === 0);
  countEl.textContent = `${matched} of ${items.length} commands`;
  footEl.textContent = query ? `Filtered by "${rawQuery.trim()}"` : 'Ready';

  if (!animate) return;

  gsap.set(wrap, { height: 'auto' });
  const nextHeight = wrap.offsetHeight;
  gsap.fromTo(
    wrap,
    { height: prevHeight },
    { height: nextHeight, duration: FILTER_DURATION, ease: EASE, overwrite: true },
  );

  Flip.from(state, {
    targets: items,
    duration: FILTER_DURATION,
    ease: EASE,
    scale: false,
    absoluteOnLeave: true,
    onEnter: (els) =>
      gsap.fromTo(els, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: FILTER_DURATION * 0.8, ease: EASE }),
    onLeave: (els) =>
      gsap.to(els, { opacity: 0, y: -6, duration: FILTER_DURATION * 0.55, ease: 'power1.in' }),
  });
}

function stopTyping() {
  if (typeTimer) {
    clearTimeout(typeTimer);
    typeTimer = null;
  }
}

function streamQuery(targetQuery) {
  stopTyping();
  chips.forEach((chip) => chip.classList.toggle('is-active', chip.dataset.sampleQuery === targetQuery));

  if (!targetQuery) {
    input.value = '';
    applyFilter('', true);
    return;
  }

  let length = 0;
  function step() {
    length++;
    input.value = targetQuery.slice(0, length);
    applyFilter(input.value, true);
    if (length < targetQuery.length) {
      typeTimer = setTimeout(step, CHAR_INTERVAL);
    } else {
      typeTimer = null;
    }
  }
  step();
}

input.addEventListener('input', () => {
  stopTyping();
  chips.forEach((chip) => chip.classList.toggle('is-active', chip.dataset.sampleQuery === input.value));
  applyFilter(input.value, true);
});

chips.forEach((chip) => {
  chip.addEventListener('click', () => streamQuery(chip.dataset.sampleQuery));
});

applyFilter('', false);
