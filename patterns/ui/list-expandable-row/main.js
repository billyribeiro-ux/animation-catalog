/**
 * Expandable list row: clicking a list row measures its hidden drawer, opens the container
 * height smoothly while rotating its indicator and drawing an active side rail, then staggers
 * the nested release notes and metric tiles into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.4; // seconds to open the row panel height
const COLLAPSE_DURATION = 0.65; // seconds to close an open row
const DETAIL_DURATION = 0.75; // seconds for each nested detail group to arrive
const DETAIL_STAGGER = 0.14; // seconds between detail copy, metric tiles and footer
const DETAIL_OFFSET = 0.62; // seconds after click when inner details begin entering
const EASE = 'power2.inOut'; // height and indicator easing curve
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const timelines = new WeakMap();
let openRow = null;

function setClosed(row) {
  const panel = row.querySelector('[data-panel]');
  const details = row.querySelectorAll('[data-detail]');
  const rail = row.querySelector('.row-rail');
  const chevron = row.querySelector('.chevron');
  gsap.set(panel, { height: 0 });
  gsap.set(details, { autoAlpha: 0, y: 14 });
  gsap.set(rail, { scaleY: 0 });
  gsap.set(chevron, { rotation: 0 });
}

rows.forEach(setClosed);

function collapse(row) {
  const prev = timelines.get(row);
  if (prev) prev.kill();

  const trigger = row.querySelector('.row-trigger');
  const panel = row.querySelector('[data-panel]');
  const details = row.querySelectorAll('[data-detail]');
  const rail = row.querySelector('.row-rail');
  const chevron = row.querySelector('.chevron');

  row.classList.remove('is-open');
  trigger.setAttribute('aria-expanded', 'false');

  const tl = gsap.timeline();
  tl.to(details, { autoAlpha: 0, y: 8, duration: COLLAPSE_DURATION * 0.45, ease: 'power2.in' }, 0)
    .to(panel, { height: 0, duration: COLLAPSE_DURATION, ease: EASE }, 0.06)
    .to(rail, { scaleY: 0, duration: COLLAPSE_DURATION * 0.75, ease: 'power2.in' }, 0)
    .to(chevron, { rotation: 0, duration: COLLAPSE_DURATION * 0.85, ease: EASE }, 0);
  timelines.set(row, tl);
}

function expand(row) {
  const prev = timelines.get(row);
  if (prev) prev.kill();

  const trigger = row.querySelector('.row-trigger');
  const panel = row.querySelector('[data-panel]');
  const details = row.querySelectorAll('[data-detail]');
  const rail = row.querySelector('.row-rail');
  const chevron = row.querySelector('.chevron');
  const targetHeight = panel.scrollHeight;

  row.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');

  const tl = gsap.timeline();
  tl.to(
    panel,
    {
      height: targetHeight,
      duration: EXPAND_DURATION,
      ease: EASE,
      onComplete: () => gsap.set(panel, { height: 'auto' }),
    },
    0,
  )
    .to(rail, { scaleY: 1, duration: EXPAND_DURATION * 0.85, ease: 'power2.out' }, 0)
    .to(chevron, { rotation: 180, duration: EXPAND_DURATION * 0.8, ease: EASE }, 0)
    .fromTo(
      details,
      { autoAlpha: 0, y: 14 },
      {
        autoAlpha: 1,
        y: 0,
        duration: DETAIL_DURATION,
        stagger: DETAIL_STAGGER,
        ease: 'power3.out',
      },
      DETAIL_OFFSET,
    );
  timelines.set(row, tl);
}

rows.forEach((row) => {
  row.querySelector('.row-trigger').addEventListener('click', () => {
    if (openRow === row) {
      collapse(row);
      openRow = null;
      return;
    }
    if (openRow) collapse(openRow);
    expand(row);
    openRow = row;
  });
});
