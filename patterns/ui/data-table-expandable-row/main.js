/**
 * Expandable table row.
 *
 * Clicking a row unfolds an inline detail panel in place: the panel eases to its natural
 * height, its lines cascade in while the row's border picks up an accent highlight and the
 * chevron turns over. One row stays open at a time; clicking the open row folds it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 'power3.inOut'; // curve for the unfold
const HEIGHT_TIME = 1.15; // seconds for the panel to reach its natural height
const LINE_DELAY = 0.6; // seconds before the detail lines start arriving
const STAGGER = 0.22; // seconds between successive detail lines
const LINE_TIME = 0.8; // seconds for one detail line to arrive
const CHEV_TIME = 0.9; // seconds for the chevron to turn over
const OPEN_BORDER = 'rgba(15, 111, 79, 0.55)';
const CLOSED_BORDER = 'rgba(36, 31, 21, 0.14)';
const OPEN_TINT = '#fbfaf2';
const CLOSED_TINT = '#fffdf8';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.invoice-row')];
let openRow = null;

function open(row) {
  const detail = row.querySelector('.row-detail');
  const lines = row.querySelectorAll('.dline');
  const chev = row.querySelector('.chev');
  const accent = row.querySelector('.row-accent');
  gsap
    .timeline()
    .to(row, { borderColor: OPEN_BORDER, backgroundColor: OPEN_TINT, duration: 0.9, ease: 'power2.out' }, 0)
    .to(accent, { scaleY: 1, duration: 0.9, ease: 'power3.inOut' }, 0)
    .to(chev, { rotation: 180, duration: CHEV_TIME, ease: EASE }, 0)
    .to(detail, { height: 'auto', duration: HEIGHT_TIME, ease: EASE }, 0)
    .fromTo(
      lines,
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: LINE_TIME, ease: 'power3.out', stagger: STAGGER },
      LINE_DELAY
    );
}

function close(row) {
  const detail = row.querySelector('.row-detail');
  const lines = row.querySelectorAll('.dline');
  const chev = row.querySelector('.chev');
  const accent = row.querySelector('.row-accent');
  gsap
    .timeline()
    .to(detail, { height: 0, duration: 0.7, ease: EASE }, 0)
    .to(chev, { rotation: 0, duration: 0.6, ease: EASE }, 0)
    .to(accent, { scaleY: 0, duration: 0.45, ease: 'power3.in' }, 0)
    .to(lines, { autoAlpha: 0, y: 8, duration: 0.3, ease: 'power2.in' }, 0)
    .to(row, { borderColor: CLOSED_BORDER, backgroundColor: CLOSED_TINT, duration: 0.5, ease: 'power2.out' }, 0.15);
}

rows.forEach((row) => {
  row.addEventListener('click', () => {
    if (openRow === row) {
      close(row);
      openRow = null;
      return;
    }
    if (openRow) close(openRow);
    openRow = row;
    open(row);
  });
  row.querySelectorAll('.actions button').forEach((button) => {
    button.addEventListener('click', (event) => event.stopPropagation());
  });
});
