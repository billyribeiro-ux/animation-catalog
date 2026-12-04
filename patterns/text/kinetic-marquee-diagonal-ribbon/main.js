/**
 * Diagonal ribbon marquee. The tilt lives on the band and the loop on the inner row, so the
 * rotation never disturbs the marquee maths: the row is two identical chunks and a linear
 * tween of half its own width lands exactly on the seam, repeating forever.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_PHRASE = 'Open studio — Friday 19:00 — wine & type — free entry';
const REPEATS_PER_CHUNK = 3; // phrase copies inside one chunk; more copies widen the loop
const MIN_COVERAGE = 1.5; // a chunk must span at least this multiple of the viewport
const RIBBON_SECONDS = 16; // seconds for the ribbon to travel one chunk width
const TILT_DEG = -6.5; // degrees the ribbon leans off the horizontal
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const stage = document.querySelector('.stage');
stage.style.setProperty('--tilt', `${TILT_DEG}deg`);

const chunk = document.createElement('span');
chunk.className = 'chunk';
const addCopy = (index) => {
  const word = document.createElement('span');
  word.textContent = RIBBON_PHRASE;
  chunk.appendChild(word);
  chunk.appendChild(document.createElement('i'));
};
for (let index = 0; index < REPEATS_PER_CHUNK; index++) addCopy(index);
row.appendChild(chunk);
let extra = REPEATS_PER_CHUNK;
while (chunk.getBoundingClientRect().width < window.innerWidth * MIN_COVERAGE) {
  addCopy(extra++);
}
row.appendChild(chunk.cloneNode(true));

gsap.to(row, { xPercent: -50, ease: 'none', duration: RIBBON_SECONDS, repeat: -1 });
