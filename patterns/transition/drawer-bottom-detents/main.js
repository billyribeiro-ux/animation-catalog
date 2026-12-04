/**
 * Bottom sheet detents. The sheet is a fixed-height panel that slides on the Y axis
 * between two detents: a half-height peek (46% of the viewport) and a full-height
 * (88%) state. Clicking the header moves it smoothly to the other detent; the queue
 * content below cascades in as it arrives, and a scrim dims the page behind.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHEET_VH = 0.88; // sheet height as a fraction of the viewport
const PEEK_VH = 0.46; // the peek detent as a fraction of the viewport
const SLIDE = 2.2; // seconds between detents; in-out keeps it readable mid-flight
const EASE = 'power3.inOut';
const CLOSE_TIME = 0.7; // seconds for the collapse back to the peek
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const header = document.querySelector('[data-sheet-header]');
const scrim = document.querySelector('[data-scrim]');
const content = [...document.querySelectorAll('[data-detent-content]')];

let expanded = false;
let current = null;

function peekOffset() {
  // Positive Y pushes the sheet down so only the peek detent stays visible.
  return sheet.offsetHeight * (1 - PEEK_VH / SHEET_VH);
}

// Start at the peek detent.
gsap.set(sheet, { y: peekOffset() });
gsap.set(content, { autoAlpha: 0, y: 18 });

function expand() {
  if (current) current.kill();
  expanded = true;
  sheet.classList.add('expanded');
  scrim.style.pointerEvents = 'auto';
  current = gsap
    .timeline()
    .to(scrim, { opacity: 1, duration: SLIDE * 0.55, ease: 'power1.out' }, 0)
    .to(sheet, { y: 0, duration: SLIDE, ease: EASE }, 0)
    .to(
      content,
      {
        autoAlpha: 1,
        y: 0,
        duration: SLIDE * 0.3,
        ease: 'power2.out',
        stagger: SLIDE * 0.08,
      },
      SLIDE * 0.4
    );
}

function collapse() {
  if (current) current.kill();
  expanded = false;
  sheet.classList.remove('expanded');
  scrim.style.pointerEvents = 'none';
  current = gsap
    .timeline({
      onComplete() {
        gsap.set(content, { autoAlpha: 0, y: 18 });
      },
    })
    .to(scrim, { opacity: 0, duration: CLOSE_TIME * 0.7, ease: 'power1.in' }, 0)
    .to(sheet, { y: peekOffset(), duration: CLOSE_TIME, ease: EASE }, 0)
    .to(content, { autoAlpha: 0, y: 12, duration: CLOSE_TIME * 0.5, ease: 'power2.in' }, 0);
}

function toggle() {
  if (expanded) collapse();
  else expand();
}

header.addEventListener('click', toggle);
scrim.addEventListener('click', collapse);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && expanded) collapse();
});
window.addEventListener('resize', () => {
  if (!expanded) gsap.set(sheet, { y: peekOffset() });
});
