/**
 * Braille emboss line. Each headline word keeps its crisp print while a roller travels down
 * the sheet embossing the matching braille cells into the heavy paper: dots rise cell by
 * cell under a raking light, and a sheen sweep passes over the finished embossing.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the embossing lags behind the scroll
const WORDS = ['READ', 'BY', 'TOUCH'];
const BRAILLE = {
  A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5], F: [1, 2, 4], G: [1, 2, 4, 5],
  H: [1, 2, 5], I: [2, 4], J: [2, 4, 5], K: [1, 3], L: [1, 2, 3], M: [1, 3, 4], N: [1, 3, 4, 5],
  O: [1, 3, 5], P: [1, 2, 3, 4], Q: [1, 2, 3, 4, 5], R: [1, 2, 3, 5], S: [2, 3, 4], T: [2, 3, 4, 5],
  U: [1, 3, 6], V: [1, 2, 3, 6], W: [2, 4, 5, 6], X: [1, 3, 4, 6], Y: [1, 3, 4, 5, 6], Z: [1, 3, 5, 6],
};
const DOT_POS = { 1: [0, 0], 2: [23, 0], 3: [0, 23], 4: [23, 23], 5: [0, 46], 6: [23, 46] };
const DOT_ROW = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 2 };
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const rowsHost = document.querySelector('[data-rows]');
const roller = document.querySelector('[data-roller]');
const sweep = document.querySelector('[data-sweep]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

WORDS.forEach((word) => {
  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.row = '';
  const h2 = document.createElement('h2');
  h2.className = 'word';
  h2.textContent = word;
  const cells = document.createElement('div');
  cells.className = 'cells';
  [...word].forEach((ch) => {
    const cell = document.createElement('span');
    cell.className = 'cell';
    (BRAILLE[ch] || []).forEach((d) => {
      const dot = document.createElement('span');
      dot.className = 'dot';
      const [x, y] = DOT_POS[d];
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.dataset.dotRow = String(DOT_ROW[d]);
      cell.appendChild(dot);
    });
    cells.appendChild(cell);
  });
  row.append(h2, cells);
  rowsHost.appendChild(row);
});

document.fonts.ready.then(() => {
  // Each dot's moment on the timeline comes from where it sits on the sheet, so the roller
  // and the dots it embosses stay in sync.
  const sheetBox = sheet.getBoundingClientRect();
  const items = [];
  sheet.querySelectorAll('.dot').forEach((dot) => {
    const box = dot.getBoundingClientRect();
    const frac = (box.top + box.height / 2 - sheetBox.top) / sheetBox.height;
    items.push({ dot, t: 0.03 + frac * 0.74 });
  });

  if (reduced) {
    gsap.set(sheet.querySelectorAll('.dot'), { autoAlpha: 1, scale: 1, y: 0 });
    return;
  }

  const tl = gsap.timeline({
    defaults: { ease: 'power2.out' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  // The roller travels the sheet; dots rise as it passes.
  tl.fromTo(roller, { autoAlpha: 0, top: '10%' }, { autoAlpha: 1, duration: 0.03 }, 0.01);
  tl.to(roller, { top: '88%', duration: 0.76, ease: 'none' }, 0.03);
  tl.to(roller, { autoAlpha: 0, duration: 0.04 }, 0.8);
  items.forEach(({ dot, t }) => {
    tl.fromTo(dot, { autoAlpha: 0, scale: 0.3, y: 4 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.05 }, t);
  });

  // A raking sheen sweeps the finished embossing once.
  gsap.set(sweep, { skewX: -14 });
  tl.fromTo(sweep, { xPercent: -20, autoAlpha: 0 }, { autoAlpha: 0.8, duration: 0.05 }, 0.85);
  tl.to(sweep, { xPercent: 420, duration: 0.12, ease: 'power1.in' }, 0.86);
  tl.to(sweep, { autoAlpha: 0, duration: 0.03 }, 0.97);
});
