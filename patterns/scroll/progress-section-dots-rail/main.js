/**
 * Section dots rail.
 *
 * A fixed rail of dots sits at the right edge of the viewport, one per page section. The dot
 * of the section currently under the viewport's centre line expands into an accent pill and
 * reveals its label; the previous one relaxes. The active index is recomputed every frame
 * from section geometry, so programmatic scrollTo jumps resolve on the next tick.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CENTER = 0.5; // fraction of the viewport height used as the active-section test line
// ---------------------------------------------------------------------------------------------

const dots = [...document.querySelectorAll('[data-dot]')];
const sections = dots.map((dot) => document.querySelector(dot.getAttribute('href')));
let active = -1;

function frame() {
  const line = window.scrollY + window.innerHeight * CENTER;
  let index = 0;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].offsetTop <= line) index = i;
  }
  if (index !== active) {
    active = index;
    dots.forEach((dot, i) => dot.classList.toggle('active', i === active));
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
