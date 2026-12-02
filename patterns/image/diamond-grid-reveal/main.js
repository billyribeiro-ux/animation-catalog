/**
 * Diamond grid reveal. The picture is cut into a lattice of diamonds: one filling every even
 * cell of a grid and one centred on every odd cell's bottom-right corner. Together they tile
 * the stage. Scroll scales them in along the diagonals, so the image assembles over the
 * headline from the top-left corner to the bottom-right.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 16; // grid columns
const ROWS = 9; // grid rows; with COLS they set how many diamonds the picture is cut into
const EACH = 0.03; // timeline time between one diagonal and the next
const POP = 0.3; // timeline time a diamond takes to scale in
const PIN = 2; // viewports of scroll the hero stays pinned for
const SCRUB = 1; // seconds the diamonds lag behind the scroll
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const lattice = document.querySelector('[data-lattice]');
const counter = document.querySelector('[data-tiles]');
lattice.style.setProperty('--cols', COLS);
lattice.style.setProperty('--rows', ROWS);

// Each diamond shows its own slice of the whole picture through background-position.
const gems = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const corner = (col + row) % 2; // odd cells own the diamond centred on their bottom-right corner
    const x = col + corner * 0.5;
    const y = row + corner * 0.5;
    gems.push({
      diagonal: col + row,
      html: `<i class="gem" style="left:${((x / COLS) * 100).toFixed(3)}%;top:${((y / ROWS) * 100).toFixed(3)}%;background-position:${((x / (COLS - 1)) * 100).toFixed(3)}% ${((y / (ROWS - 1)) * 100).toFixed(3)}%"></i>`,
    });
  }
}
gems.sort((a, b) => a.diagonal - b.diagonal);
lattice.innerHTML = gems.map((gem) => gem.html).join('');

// How many diamonds are in place after each diagonal, for the readout.
const placed = [];
gems.forEach((gem) => (placed[gem.diagonal] = (placed[gem.diagonal] ?? 0) + 1));
for (let at = 1; at < placed.length; at++) placed[at] += placed[at - 1] ?? 0;
const total = gems[gems.length - 1].diagonal * EACH + POP;

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const set = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const at = Math.min(placed.length - 1, Math.floor((self.progress * total) / EACH));
        counter.textContent = String(placed.filter((_, index) => index <= at).pop() ?? 0).padStart(3, '0');
      },
    },
  });
  gsap.utils.toArray('.gem', lattice).forEach((gem, at) => {
    set.fromTo(gem, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: POP, ease: 'power2.out' }, gems[at].diagonal * EACH);
  });
} else {
  gsap.set('.gem', { scale: 1, opacity: 1 });
  counter.textContent = String(gems.length);
}
