/**
 * Kirigami lattice cut-open. The old page is a paper sheet. First a connected lattice of seams
 * is cut across it, then every cell hinges open — checkerboard handedness, centre out — so the
 * sheet stretches into an auxetic lattice of diamonds with the next page showing through the
 * open work, before the flaps twist away and the swap is complete.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 4; // cells across
const ROWS = 3; // cells down
const OPEN_START = 0.3; // flaps begin hinging open
const OPEN_END = 0.74; // full auxetic lattice of diamonds
const OPEN_ANGLE = 48; // degrees each flap swings off the sheet
const OPEN_SCALE = 0.62; // flap scale at full open
const EXIT_END = 0.99; // flaps twisted away, new page clean
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const tilesEl = document.querySelector('[data-tiles]');
const seamsEl = document.querySelector('[data-seams]');
const backdrop = document.querySelector('[data-backdrop]');
const newInner = document.querySelector('[data-new-inner]');
const trigger = document.querySelector('[data-trigger]');

const tiles = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    const left = (c * 100) / COLS;
    const top = (r * 100) / ROWS;
    const right = 100 - ((c + 1) * 100) / COLS;
    const bottom = 100 - ((r + 1) * 100) / ROWS;
    tile.style.clipPath = `inset(${top}% ${right}% ${bottom}% ${left}%)`;
    tile.appendChild(sheet.cloneNode(true));
    gsap.set(tile, { transformOrigin: `${((c + 0.5) * 100) / COLS}% ${((r + 0.5) * 100) / ROWS}%` });
    tilesEl.appendChild(tile);
    tiles.push({ el: tile, c, r });
  }
}
sheet.style.visibility = 'hidden';

// The connected lattice of cuts along the inner grid lines
const seams = [];
for (let c = 1; c < COLS; c++) {
  const seam = document.createElement('div');
  seam.className = 'seam v';
  seam.style.left = `${(c * 100) / COLS}%`;
  gsap.set(seam, { scaleY: 0, transformOrigin: '50% 0%' });
  seamsEl.appendChild(seam);
  seams.push(seam);
}
for (let r = 1; r < ROWS; r++) {
  const seam = document.createElement('div');
  seam.className = 'seam h';
  seam.style.top = `${(r * 100) / ROWS}%`;
  gsap.set(seam, { scaleX: 0, transformOrigin: '0% 50%' });
  seamsEl.appendChild(seam);
  seams.push(seam);
}

const rank = (c, r) => Math.abs(c - (COLS - 1) / 2) + Math.abs(r - (ROWS - 1) / 2);

const tl = gsap.timeline({ paused: true });
seams.forEach((seam, i) => {
  const prop = seam.classList.contains('v') ? 'scaleY' : 'scaleX';
  tl.fromTo(seam, { [prop]: 0 }, { [prop]: 1, duration: 0.16, ease: 'power3.out' }, 0.02 + i * 0.05);
});
tiles.forEach(({ el, c, r }) => {
  const dir = (c + r) % 2 === 0 ? 1 : -1; // counter-rotating cells: the auxetic hinge
  tl.to(el, { rotation: OPEN_ANGLE * dir, scale: OPEN_SCALE, duration: OPEN_END - OPEN_START, ease: 'power2.inOut' }, OPEN_START + 0.03 * rank(c, r));
});
tl.fromTo(newInner, { scale: 1.07 }, { scale: 1, duration: 0.55, ease: 'power2.out' }, OPEN_START);
tl.to(seamsEl, { autoAlpha: 0, duration: 0.12, ease: 'none' }, OPEN_END - 0.08);
tl.to(backdrop, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, OPEN_END + 0.02);
tiles.forEach(({ el, c, r }) => {
  const dir = (c + r) % 2 === 0 ? 1 : -1;
  tl.to(el, { rotation: (OPEN_ANGLE + 28) * dir, scale: 0.1, autoAlpha: 0, duration: 0.18, ease: 'power3.in' }, OPEN_END - 0.02 + 0.03 * rank(c, r));
});

let open = false;
trigger.addEventListener('click', () => {
  if (tl.isActive()) return;
  open = !open;
  trigger.textContent = open ? 'Fold the sheet back' : 'Open the lattice';
  if (open) tl.play(0);
  else tl.reverse();
});
