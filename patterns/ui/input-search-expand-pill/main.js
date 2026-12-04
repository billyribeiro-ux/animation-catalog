/**
 * Expanding search pill. The control rests as a compact circle with a magnifier. On
 * focus it expands leftward into a full search bar — the icon glides to the left edge,
 * the placeholder and caret appear, the ⌘K chip fades, and a suggestion panel filters
 * the docs as the query is typed. On blur with an empty field it collapses back to the
 * circle; Escape clears and collapses.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_W = 46; // px, the resting circle
const OPEN_W = 340; // px width of the expanded pill
const GROW = 0.6; // seconds for the expansion
const COLLAPSE = 0.45; // seconds for the collapse
const MAX_ROWS = 3; // suggestions shown at once
// ---------------------------------------------------------------------------------------------

const DOCS = [
  { t: 'Grid layout fundamentals', k: 'Layout' },
  { t: 'Grid layout for dense dashboards', k: 'Layout' },
  { t: 'Grid lines, gaps and naming', k: 'Layout' },
  { t: 'Grid template areas in practice', k: 'Layout' },
  { t: 'Subgrid in production', k: 'Layout' },
  { t: 'Flexbox vs grid: choosing', k: 'Layout' },
  { t: 'Container queries guide', k: 'Responsive' },
  { t: 'Scroll-driven animations', k: 'Motion' },
];

const search = document.querySelector('[data-search]');
const input = document.querySelector('[data-input]');
const panel = document.querySelector('[data-suggest]');

const expand = () => {
  search.classList.add('open');
  gsap.to(search, { width: OPEN_W, duration: GROW, ease: 'expo.out' });
};

const collapse = () => {
  search.classList.remove('open');
  panel.classList.remove('show');
  gsap.to(search, { width: COLLAPSED_W, duration: COLLAPSE, ease: 'power3.inOut' });
};

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

const hl = (text, q) => {
  if (!q) return esc(text);
  const at = text.toLowerCase().indexOf(q);
  if (at < 0) return esc(text);
  return esc(text.slice(0, at)) + '<mark>' + esc(text.slice(at, at + q.length)) + '</mark>' + esc(text.slice(at + q.length));
};

const render = () => {
  const q = input.value.trim().toLowerCase();
  if (!q) {
    panel.classList.remove('show');
    return;
  }
  const hits = DOCS.filter((d) => d.t.toLowerCase().includes(q)).slice(0, MAX_ROWS);
  panel.innerHTML = hits.length
    ? hits.map((d) => `<div class="row"><span>${hl(d.t, q)}</span><small>${esc(d.k)}</small></div>`).join('')
    : `<div class="none">Nothing in the guide for “${esc(q)}”.</div>`;
  panel.classList.add('show');
  gsap.from(panel.children, { y: 8, opacity: 0, duration: 0.4, ease: 'power2.out', stagger: 0.05, clearProps: 'all' });
};

input.addEventListener('focus', expand);
input.addEventListener('input', render);
input.addEventListener('blur', () => {
  if (!input.value.trim()) collapse();
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    input.value = '';
    collapse();
    input.blur();
  }
});
