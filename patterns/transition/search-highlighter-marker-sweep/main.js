/**
 * Highlighter marker sweep. Submitting the search wraps every occurrence of the query in the
 * results with a skewed ink layer, then sweeps it across each matched term in reading order —
 * each highlight grows from its word's left edge like a felt marker dragged across the page —
 * while the tally counts up. Clear wipes the ink back off.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const QUERY = 'quiet'; // the term the archive is searched for
const SWEEP = 0.8; // seconds one highlight takes to sweep across its word
const STAGGER = 0.26; // seconds between successive highlights
const SKEW = -8; // degrees of marker tilt on the ink layer
const COUNT_UP = 0.9; // seconds the tally takes to reach its final count
// ---------------------------------------------------------------------------------------------

const searchButton = document.querySelector('[data-search]');
const clearButton = document.querySelector('[data-clear]');
const tallyEl = document.querySelector('[data-tally]');
const results = gsap.utils.toArray('.result');

// Wrap every occurrence of the query in a .mark with an .mark-ink layer behind the glyphs.
function highlight(root, word) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const re = new RegExp(`(${word})`, 'ig');
  nodes.forEach((node) => {
    if (!node.nodeValue.match(re)) return;
    const parts = node.nodeValue.split(re); // matches land on the odd indices
    const frag = document.createDocumentFragment();
    parts.forEach((part, index) => {
      if (index % 2 === 1) {
        const span = document.createElement('span');
        span.className = 'mark';
        const ink = document.createElement('i');
        ink.className = 'mark-ink';
        const text = document.createElement('span');
        text.className = 'mark-text';
        text.textContent = part;
        span.append(ink, text);
        frag.appendChild(span);
      } else if (part) {
        frag.appendChild(document.createTextNode(part));
      }
    });
    node.parentNode.replaceChild(frag, node);
  });
}

results.forEach((result) => highlight(result, QUERY));
const inks = gsap.utils.toArray('.mark-ink');
gsap.set(inks, { scaleX: 0, skewX: SKEW, transformOrigin: '0% 50%' });

let busy = false;
let shown = 0;

function countTo(target) {
  const tally = { n: shown };
  gsap.to(tally, {
    n: target,
    duration: COUNT_UP,
    ease: 'power1.out',
    onUpdate: () => {
      tallyEl.textContent = String(Math.round(tally.n));
    },
  });
  shown = target;
}

searchButton.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  countTo(inks.length);
  gsap.fromTo(inks, { scaleX: 0 }, {
    scaleX: 1,
    duration: SWEEP,
    stagger: STAGGER,
    ease: 'power2.inOut',
    onComplete: () => {
      busy = false;
    },
  });
});

clearButton.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  countTo(0);
  gsap.to(inks, {
    scaleX: 0,
    transformOrigin: '100% 50%',
    duration: SWEEP * 0.5,
    stagger: 0.04,
    ease: 'power2.in',
    onComplete: () => {
      gsap.set(inks, { transformOrigin: '0% 50%' });
      busy = false;
    },
  });
});
