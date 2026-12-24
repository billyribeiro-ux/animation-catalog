/**
 * Reading-order flip: a 4×4 concrete poem reads down its columns (poem one) with CSS
 * reading-flow: grid-columns. One click glides every word (GSAP Flip) into the cell where it
 * reads across the rows (poem two), switches reading-flow to grid-rows, and moves the cobalt
 * numerals from the column heads to the row heads.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 0.95; // seconds one word takes to reach its new cell
const STAGGER = 0.012; // seconds between words starting the glide
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

// The sixteen tokens in poem A's reading order (down the columns). B_INDEX maps each token to
// its position in poem B (across the rows): the same words, read the other way.
//   A: "the ink the light / of this page keeps / all words left on / a night of this"
//   B: "this page keeps all / the words the ink / left on a night / of light of this"
const TOKENS = ['the', 'ink', 'the', 'light', 'of', 'this', 'page', 'keeps', 'all', 'words', 'left', 'on', 'a', 'night', 'of', 'this'];
const B_INDEX = [4, 7, 6, 13, 12, 0, 1, 2, 3, 5, 8, 9, 10, 11, 14, 15];

const stage = document.querySelector('[data-stage]');
const grid = document.querySelector('[data-grid]');
const colNums = document.querySelector('[data-colnums]');
const rowNums = document.querySelector('[data-rownums]');
const hint = document.querySelector('[data-hint]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cellA = (i) => `${(i % 4) + 1} / ${Math.floor(i / 4) + 1}`; // down the columns
const cellB = (j) => `${Math.floor(j / 4) + 1} / ${(j % 4) + 1}`; // across the rows

const words = TOKENS.map((token) => {
  const el = document.createElement('span');
  el.className = 'word';
  el.textContent = token;
  grid.appendChild(el);
  return el;
});

const place = (rows) => words.forEach((el, i) => { el.style.gridArea = rows ? cellB(B_INDEX[i]) : cellA(i); });
place(false);

let rows = false;
stage.addEventListener('click', () => {
  rows = !rows;
  const state = Flip.getState(words);
  stage.classList.toggle('is-rows', rows);
  place(rows);
  gsap.to(colNums, { autoAlpha: rows ? 0 : 1, duration: 0.3, ease: 'power1.out' });
  gsap.to(rowNums, { autoAlpha: rows ? 1 : 0, duration: 0.3, ease: 'power1.out' });
  hint.textContent = rows ? 'Click again to read down the columns' : 'Click the poem to flip the reading';
  if (!reduced) Flip.from(state, { duration: GLIDE, ease: EASE, stagger: STAGGER });
});

// The page is composed at 1280×720 and scales to fit any viewport.
const fit = () => document.documentElement.style.setProperty('--s', String(Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
window.addEventListener('resize', fit);
fit();
