/**
 * Centre-growing underline. The input rests on a dim hairline. On focus a crisp accent
 * line draws outward from the centre of the field until it spans the whole width; on
 * blur it retreats to the centre again. Typing filters a small essay archive so the
 * line has real work to introduce.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 1.25; // seconds for the accent line to draw out from the centre
const SHRINK = 0.45; // seconds for it to retreat on blur
const ROWS = 5; // most results shown at once
// ---------------------------------------------------------------------------------------------

const ESSAYS = [
  { t: 'The mountain year', a: 'R. Ammons', y: '1996' },
  { t: 'On mountain light', a: 'H. Cartwright', y: '1988' },
  { t: 'Mountains of the mind', a: 'F. Mooney', y: '2003' },
  { t: 'The month of fog', a: 'I. Sund', y: '2015' },
  { t: 'The morning walk', a: 'L. Tsang', y: '2021' },
  { t: 'A grammar of light', a: 'P. Osei', y: '2012' },
  { t: 'Light on water', a: 'M. Kavan', y: '1979' },
  { t: 'Notes on lighthouses', a: 'D. Ferro', y: '2008' },
  { t: 'The quiet hour', a: 'S. Brill', y: '2019' },
  { t: 'Reading rooms', a: 'A. Whitlock', y: '1984' },
  { t: 'Ink, paper, patience', a: 'J. Halloran', y: '2001' },
  { t: 'Winter margins', a: 'T. Nakai', y: '2017' },
];

const input = document.querySelector('[data-search]');
const accent = document.querySelector('[data-accent]');
const baseline = document.querySelector('[data-baseline]');
const matchesEl = document.querySelector('[data-matches]');
const list = document.querySelector('[data-results]');

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

const hl = (text, q) => {
  if (!q) return esc(text);
  const lower = text.toLowerCase();
  const at = lower.indexOf(q);
  if (at < 0) return esc(text);
  return esc(text.slice(0, at)) + '<mark>' + esc(text.slice(at, at + q.length)) + '</mark>' + esc(text.slice(at + q.length));
};

const row = (e, q) => `<li><span class="t">${hl(e.t, q)}</span><span class="a">${esc(e.a)} · ${esc(e.y)}</span></li>`;

const render = () => {
  const query = input.value.trim().toLowerCase();
  if (!query) {
    matchesEl.textContent = 'Showing latest additions';
    list.innerHTML = ESSAYS.slice(0, 4).map((e) => row(e, '')).join('');
    return;
  }
  const hits = ESSAYS.filter((e) => (e.t + ' ' + e.a).toLowerCase().includes(query)).slice(0, ROWS);
  matchesEl.textContent = hits.length === 1 ? '1 essay matches' : `${hits.length} essays match`;
  list.innerHTML = hits.length
    ? hits.map((e) => row(e, query)).join('')
    : `<li class="none">Nothing on the shelves for “${esc(query)}” — try a broader word.</li>`;
  gsap.from(list.children, { y: 10, opacity: 0, duration: 0.5, ease: 'power2.out', stagger: 0.05, clearProps: 'all' });
};

gsap.set(accent, { scaleX: 0 });

input.addEventListener('focus', () => {
  gsap.to(accent, { scaleX: 1, duration: GROW, ease: 'power3.out' });
  gsap.to(baseline, { opacity: 0.45, duration: 0.4 });
});
input.addEventListener('blur', () => {
  gsap.to(accent, { scaleX: 0, duration: SHRINK, ease: 'power2.in' });
  gsap.to(baseline, { opacity: 1, duration: 0.4 });
});
input.addEventListener('input', render);

render();
