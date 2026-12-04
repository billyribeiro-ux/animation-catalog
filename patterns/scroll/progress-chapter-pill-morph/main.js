/**
 * Floating chapter pill.
 *
 * A pill docked at the top centre of the viewport shows the current chapter of a long
 * document. When a new section crosses the viewport's centre line, the label rolls vertically
 * inside a clipped window, the pill animates to the new label's measured width, the number
 * badge flips, and a hairline bar inside the pill tracks overall progress.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CENTER = 0.5; // fraction of the viewport height used as the active-chapter test line
const MORPH = 0.55; // seconds the width / roll transition takes
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('[data-pill]');
const badge = document.querySelector('[data-badge]');
const stack = document.querySelector('[data-stack]');
const rows = [...document.querySelectorAll('[data-row]')];
const bar = document.querySelector('[data-bar]');
const chapters = [...document.querySelectorAll('[data-chapter]')];

let widths = [];
let rowHeight = 17;
let active = -1;

function measure() {
  rowHeight = rows[0].offsetHeight || 17;
  widths = rows.map((row) => row.offsetWidth);
  const chrome = pill.offsetWidth - stack.offsetWidth; // padding, badge, gap, borders
  pill.style.width = `${chrome + widths[0]}px`;
}

function setChapter(index, instant = false) {
  badge.textContent = String(index + 1).padStart(2, '0');
  gsap.to(stack, { y: -index * rowHeight, duration: instant ? 0 : MORPH, ease: 'power3.inOut' });
  gsap.to(pill, { width: pill.offsetWidth - stack.offsetWidth + widths[index], duration: instant ? 0 : MORPH, ease: 'power3.inOut' });
}

function frame() {
  const line = window.scrollY + window.innerHeight * CENTER;
  let index = -1;
  for (let i = 0; i < chapters.length; i++) {
    if (chapters[i].offsetTop <= line) index = i;
  }
  if (index === -1) index = 0;
  if (index !== active) {
    active = index;
    setChapter(active, active === 0 && window.scrollY === 0);
  }
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  bar.style.transform = `scaleX(${p})`;
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  measure();
  active = 0;
  badge.textContent = '01';
  gsap.set(stack, { y: 0 });
  window.addEventListener('resize', () => {
    measure();
    if (active > 0) setChapter(active, true);
  });
  requestAnimationFrame(frame);
});
