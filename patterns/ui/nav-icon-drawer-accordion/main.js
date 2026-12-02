/**
 * Hover-expanding icon drawer with synchronized accordion menus.
 *
 * Resting as a compact 76 px icon rail, the drawer widens on pointer entry while labels and
 * chevrons fade into view. Moving over any navigation group smoothly expands its accordion
 * sub-links and rotates its chevron while collapsing the previously open group; leaving the
 * drawer collapses both the active accordion and the rail.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_WIDTH = 76; // px width of the resting icon rail
const EXPANDED_WIDTH = 288; // px width when hovered
const DRAWER_DURATION = 0.42; // seconds to open or close the drawer shell
const ACCORDION_DURATION = 0.36; // seconds for an accordion panel to open or close
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const scrim = document.querySelector('[data-scrim]');
const drawerTexts = [...document.querySelectorAll('[data-drawer-text]')];
const groups = [...document.querySelectorAll('[data-group]')];
const activePill = document.querySelector('[data-active-pill]');

let isExpanded = false;
let openIndex = -1;

function openGroup(index) {
  if (index === openIndex) return;
  const prevIndex = openIndex;
  openIndex = index;

  if (prevIndex >= 0) {
    const prev = groups[prevIndex];
    const prevPanel = prev.querySelector('[data-panel]');
    const prevChevron = prev.querySelector('[data-chevron]');
    prev.classList.remove('is-open');
    gsap.to(prevPanel, { height: 0, duration: ACCORDION_DURATION * 0.85, ease: 'power2.inOut', overwrite: true });
    gsap.to(prevChevron, { rotation: 0, duration: ACCORDION_DURATION * 0.8, ease: EASE, overwrite: true });
  }

  if (index >= 0) {
    const next = groups[index];
    const nextPanel = next.querySelector('[data-panel]');
    const nextChevron = next.querySelector('[data-chevron]');
    const subItems = next.querySelectorAll('.acc-sub');
    next.classList.add('is-open');
    gsap.to(nextPanel, {
      height: nextPanel.scrollHeight,
      duration: ACCORDION_DURATION,
      ease: EASE,
      overwrite: true,
    });
    gsap.to(nextChevron, { rotation: 90, duration: ACCORDION_DURATION, ease: EASE, overwrite: true });
    gsap.fromTo(
      subItems,
      { opacity: 0, x: -10 },
      { opacity: 1, x: 0, duration: ACCORDION_DURATION * 0.85, stagger: 0.04, ease: EASE, overwrite: true },
    );
    activePill.textContent = `Expanded · ${next.dataset.sectionName}`;
  }
}

function expandDrawer() {
  if (isExpanded) return;
  isExpanded = true;
  gsap.to(scrim, { opacity: 1, duration: DRAWER_DURATION, ease: EASE, overwrite: true });
  gsap.to(drawer, { width: EXPANDED_WIDTH, duration: DRAWER_DURATION, ease: EASE, overwrite: true });
  gsap.to(drawerTexts, {
    opacity: 1,
    x: 0,
    duration: DRAWER_DURATION * 0.78,
    delay: 0.06,
    stagger: 0.02,
    ease: EASE,
    overwrite: true,
  });
  gsap.to('[data-chevron]', {
    opacity: 1,
    duration: DRAWER_DURATION * 0.7,
    delay: 0.08,
    ease: EASE,
    overwrite: true,
  });
}

function collapseDrawer() {
  if (!isExpanded) return;
  isExpanded = false;
  openGroup(-1);
  gsap.to(scrim, { opacity: 0, duration: DRAWER_DURATION * 0.85, ease: 'power2.inOut', overwrite: true });
  gsap.to(drawerTexts, { opacity: 0, x: -8, duration: 0.2, ease: 'power2.in', overwrite: true });
  gsap.to('[data-chevron]', { opacity: 0, duration: 0.18, ease: 'power2.in', overwrite: true });
  gsap.to(drawer, { width: COLLAPSED_WIDTH, duration: DRAWER_DURATION * 0.9, ease: 'power2.inOut', overwrite: true });
  activePill.textContent = 'Rail collapsed · Hover drawer';
}

function pickGroupAtY(clientY) {
  let matched = -1;
  let nearest = 0;
  let bestDist = Infinity;

  groups.forEach((group, idx) => {
    const rect = group.getBoundingClientRect();
    if (clientY >= rect.top && clientY <= rect.bottom) {
      matched = idx;
    }
    const center = (rect.top + rect.bottom) * 0.5;
    const dist = Math.abs(clientY - center);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = idx;
    }
  });

  return matched >= 0 ? matched : nearest;
}

gsap.set(drawerTexts, { opacity: 0, x: -8 });
gsap.set('[data-chevron]', { opacity: 0 });

drawer.addEventListener('pointerenter', (event) => {
  expandDrawer();
  openGroup(pickGroupAtY(event.clientY));
});

drawer.addEventListener('pointermove', (event) => {
  if (!isExpanded) expandDrawer();
  openGroup(pickGroupAtY(event.clientY));
});

drawer.addEventListener('pointerleave', () => {
  collapseDrawer();
});

groups.forEach((group, index) => {
  const trigger = group.querySelector('.acc-trigger');
  trigger.addEventListener('click', () => {
    expandDrawer();
    openGroup(openIndex === index ? -1 : index);
  });
});
