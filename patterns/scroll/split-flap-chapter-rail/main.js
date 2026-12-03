/**
 * Split-flap chapter rail: a sticky top departure board flips mechanical chapter codes and
 * updates per-chapter progress bars as editorial bands scroll beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 0.24; // seconds for a single flap cell half-turn
const FLIP_STAGGER = 0.035; // seconds between adjacent cells
const SCRUB = 0.25; // seconds the progress bars trail the scroll
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('[data-band]')];
const codeCells = [...document.querySelectorAll('[data-code-bank] .flap-cell')];
const wordCells = [...document.querySelectorAll('[data-word-bank] .flap-cell')];
const segments = [...document.querySelectorAll('[data-seg]')];
const segFills = [...document.querySelectorAll('[data-seg-fill]')];
const pctEl = document.querySelector('[data-pct]');

let activeIndex = 0;

function flipBank(cells, nextText, immediate = false) {
  const padded = nextText.padEnd(cells.length, ' ');
  cells.forEach((cell, i) => {
    const ch = padded[i];
    if (cell.textContent === ch) return;
    if (immediate) {
      cell.textContent = ch;
      gsap.set(cell, { rotateX: 0 });
      return;
    }
    gsap.killTweensOf(cell);
    const tl = gsap.timeline({ delay: i * FLIP_STAGGER });
    tl.to(cell, {
      rotateX: -90,
      duration: FLIP_DURATION * 0.5,
      ease: 'power2.in',
      onComplete() {
        cell.textContent = ch;
      },
    }).fromTo(
      cell,
      { rotateX: 90 },
      { rotateX: 0, duration: FLIP_DURATION * 0.5, ease: 'power2.out' }
    );
  });
}

function setChapter(index, immediate = false) {
  if (index === activeIndex && !immediate) return;
  activeIndex = index;
  const band = bands[index];
  flipBank(codeCells, band.dataset.code, immediate);
  flipBank(wordCells, band.dataset.word, immediate);
  segments.forEach((seg, i) => seg.classList.toggle('active', i === index));
}

function syncFromProgress(progress, immediate = false) {
  const count = bands.length;
  const clamped = gsap.utils.clamp(0, 1, progress);
  pctEl.textContent = `${String(Math.round(clamped * 100)).padStart(3, '0')}%`;

  const chapterIndex = Math.min(count - 1, Math.floor(clamped * count + 0.001));
  setChapter(chapterIndex, immediate);

  segFills.forEach((fill, i) => {
    const local = gsap.utils.clamp(0, 1, clamped * count - i);
    gsap.set(fill, { scaleX: local });
  });
}

ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    syncFromProgress(self.progress, false);
  },
});

syncFromProgress(0, true);
