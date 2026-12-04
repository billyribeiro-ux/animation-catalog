/**
 * Infinite dual marquee. Each band is one row of display type assembled from two identical
 * chunks; a linear tween that translates the row by exactly half its own width lands on the
 * seam between the chunks, so repeat: -1 loops without a visible join. The lower band runs
 * the same loop backwards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOP_PHRASE = 'Motion as material';
const BOTTOM_PHRASE = 'Field & Signal — kinetic type festival';
const REPEATS_PER_CHUNK = 4; // phrase copies inside one chunk; more copies widen the loop
const MIN_COVERAGE = 1.4; // a chunk must span at least this multiple of the viewport
const TOP_SECONDS = 26; // seconds for the top band to travel one chunk, leftwards
const BOTTOM_SECONDS = 19; // seconds for the bottom band to travel one chunk, rightwards
// ---------------------------------------------------------------------------------------------

function buildRow(row, phrase) {
  row.textContent = '';
  const chunk = document.createElement('span');
  chunk.className = 'chunk';
  const addCopy = (index) => {
    const word = document.createElement('span');
    word.textContent = phrase;
    if (index % 2 === 1) word.classList.add('outline');
    chunk.appendChild(word);
    chunk.appendChild(document.createElement('i'));
  };
  for (let index = 0; index < REPEATS_PER_CHUNK; index++) addCopy(index);
  row.appendChild(chunk);
  // Widen the chunk until it comfortably covers the viewport, so the loop never shows an edge.
  let extra = REPEATS_PER_CHUNK;
  while (chunk.getBoundingClientRect().width < window.innerWidth * MIN_COVERAGE) {
    addCopy(extra++);
  }
  row.appendChild(chunk.cloneNode(true));
}

const topRow = document.querySelector('[data-row="top"]');
const bottomRow = document.querySelector('[data-row="bottom"]');
buildRow(topRow, TOP_PHRASE);
buildRow(bottomRow, BOTTOM_PHRASE);

gsap.to(topRow, { xPercent: -50, ease: 'none', duration: TOP_SECONDS, repeat: -1 });
gsap.fromTo(bottomRow, { xPercent: -50 }, { xPercent: 0, ease: 'none', duration: BOTTOM_SECONDS, repeat: -1 });
