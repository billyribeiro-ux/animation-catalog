/**
 * Collapsible app navigation rail that smoothly toggles between a compact icon-only
 * strip with floating tooltips and an expanded labeled navigation sidebar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COMPACT_WIDTH = 76; // px width when collapsed to icons only
const EXPANDED_WIDTH = 248; // px width when expanded with labels
const DURATION = 1.45; // seconds for the rail width & label choreography
const LABEL_STAGGER = 0.045; // stagger across navigation item labels
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const toggleBtn = document.querySelector('[data-toggle-rail]');
const chevron = document.querySelector('[data-chevron]');
const brand = document.querySelector('[data-brand]');
const userCopy = document.querySelector('[data-user]');
const activeTip = document.querySelector('[data-active-tip]');
const modePill = document.querySelector('[data-mode-pill]');
const viewTitle = document.querySelector('[data-view-title]');
const navItems = [...document.querySelectorAll('[data-nav]')];
const labels = [...document.querySelectorAll('.nav-label')];
const kbds = [...document.querySelectorAll('.nav-kbd')];

let expanded = false;
let railTl = null;

function setRailState(nextExpanded) {
  expanded = nextExpanded;
  if (railTl) railTl.kill();
  toggleBtn.setAttribute('aria-expanded', String(expanded));

  railTl = gsap.timeline();

  if (expanded) {
    rail.classList.remove('is-compact');
    modePill.textContent = `Rail · Expanded (${EXPANDED_WIDTH}px)`;
    railTl
      .to(activeTip, { opacity: 0, x: -6, duration: 0.28, ease: 'power2.in' }, 0)
      .to(rail, { width: EXPANDED_WIDTH, duration: DURATION, ease: EASE }, 0)
      .to(chevron, { rotation: 180, duration: DURATION * 0.7, ease: EASE }, 0.05)
      .to([brand, userCopy], { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out' }, 0.42)
      .to(
        labels,
        { opacity: 1, x: 0, duration: 0.55, stagger: LABEL_STAGGER, ease: 'power3.out' },
        0.38
      )
      .to(kbds, { opacity: 1, duration: 0.45, stagger: LABEL_STAGGER, ease: 'power2.out' }, 0.56);
  } else {
    modePill.textContent = `Rail · Compact (${COMPACT_WIDTH}px)`;
    railTl
      .to([kbds, labels, brand, userCopy], { opacity: 0, x: -8, duration: 0.35, ease: 'power2.in' }, 0)
      .to(rail, { width: COMPACT_WIDTH, duration: DURATION, ease: EASE }, 0.14)
      .to(chevron, { rotation: 0, duration: DURATION * 0.7, ease: EASE }, 0.14)
      .add(() => rail.classList.add('is-compact'), DURATION * 0.85)
      .to(activeTip, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, DURATION * 0.85);
  }
}

toggleBtn.addEventListener('click', () => setRailState(!expanded));

navItems.forEach((btn) => {
  btn.addEventListener('click', () => {
    navItems.forEach((item) => item.classList.toggle('is-active', item === btn));
    viewTitle.textContent = btn.dataset.nav;
  });
});
