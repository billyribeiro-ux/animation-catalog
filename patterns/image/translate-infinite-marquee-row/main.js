/**
 * Infinite marquee row. The set of photos is cloned once, the row is translated left at a
 * constant speed, and x is wrapped modulo half the row width. Because every cell carries
 * its own trailing margin, half the scrollWidth is an exact loop point, so the seam is
 * invisible and the motion never depends on the viewport size.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 84; // px per second, leftwards
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');

// One exact clone doubles the content and keeps half the row a perfect loop point.
[...row.children].forEach((cell) => {
  const clone = cell.cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  row.appendChild(clone);
});

const setX = gsap.quickSetter(row, 'x', 'px');
let half = row.scrollWidth / 2;
let x = 0;

gsap.ticker.add((_time, deltaMs) => {
  x -= SPEED * (deltaMs / 1000);
  while (x <= -half) x += half;
  setX(x);
});

window.addEventListener('resize', () => {
  half = row.scrollWidth / 2;
});
