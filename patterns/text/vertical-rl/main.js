/**
 * Vertical marquee: columns of vertical-rl text drift sideways in an endless loop. Each column
 * is a phrase read top to bottom; the set repeats often enough that the loop never shows an edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = [
  ['Read it slowly', 'display accent'],
  ['Issue 12 — The vertical issue', 'small'],
  ['Sideways rain', 'display'],
  ['Tate', 'upright'],
  ['Down the margin, line by line', 'small'],
  ['Up the spine', 'display accent'],
  ['Kyoto · London · Quarterly', 'small'],
  ['Turn the book', 'display'],
  ['Essays on reading top to bottom', 'small'],
  ['A quiet column', 'display'],
  ['No 12', 'upright'],
  ['Spring 2026', 'small'],
  ['Top to bottom', 'display accent'],
  ['Published four times a year', 'small'],
];
const SECONDS = 16; // time one set of columns takes to cross its own width
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');

// One set of columns, led by the issue seal.
const build = (hidden) => {
  const group = document.createElement('div');
  group.className = 'group';
  if (hidden) group.setAttribute('aria-hidden', 'true');
  const seal = document.createElement('span');
  seal.className = 'seal';
  seal.textContent = '12';
  group.append(seal);
  for (const [text, style] of COLUMNS) {
    const col = document.createElement('span');
    col.className = `col ${style}`;
    col.textContent = text;
    group.append(col);
  }
  return group;
};

const fill = () => {
  const first = track.firstElementChild;
  while (track.scrollWidth < window.innerWidth + first.offsetWidth) track.append(build(true));
};

document.fonts.ready.then(() => {
  track.append(build(false));
  fill();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const width = track.firstElementChild.offsetWidth;
  gsap.to(track, { x: -width, ease: 'none', duration: SECONDS, repeat: -1 });
});

// A wider window may need one more set to keep the loop seamless.
window.addEventListener('resize', () => track.firstElementChild && fill());
