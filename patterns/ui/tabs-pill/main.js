/**
 * Tabs Pill.
 * Slides a solid pill indicator horizontally across a recessed tab track while animating its
 * measured width so rounded endcaps stay undistorted, paired with directional panel crossfades.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PILL_DURATION = 1.65; // seconds for the pill indicator to glide between tabs
const PILL_EASE = 'power2.inOut';
const PANEL_SHIFT = 28; // horizontal px travel for incoming and outgoing tab panels
// ---------------------------------------------------------------------------------------------

const tabList = document.querySelector('[data-tab-list]');
const pill = document.querySelector('[data-tab-pill]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];

let activeIndex = 0;
let switchTl = null;

function snapPill(tab) {
  gsap.set(pill, { x: tab.offsetLeft, width: tab.offsetWidth });
}

function selectTab(nextIndex, immediate = false) {
  if (!immediate && nextIndex === activeIndex) return;
  const prevIndex = activeIndex;
  const direction = nextIndex > prevIndex ? 1 : -1;
  activeIndex = nextIndex;

  const nextTab = tabs[nextIndex];
  const prevPanel = panels[prevIndex];
  const nextPanel = panels[nextIndex];

  if (immediate) {
    tabs.forEach((tab, idx) => {
      const on = idx === nextIndex;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    });
    snapPill(nextTab);
    panels.forEach((panel, idx) => {
      const on = idx === nextIndex;
      panel.classList.toggle('is-active', on);
      gsap.set(panel, { autoAlpha: on ? 1 : 0, x: 0 });
    });
    return;
  }

  if (switchTl) switchTl.kill();
  tabs.forEach((tab, idx) => tab.setAttribute('aria-selected', String(idx === nextIndex)));
  panels.forEach((panel) => panel.classList.toggle('is-active', panel === nextPanel));

  switchTl = gsap.timeline();
  switchTl.call(() => tabs.forEach((tab) => tab.classList.remove('is-active')), null, PILL_DURATION * 0.12);
  switchTl.call(() => nextTab.classList.add('is-active'), null, PILL_DURATION * 0.76);
  switchTl.to(
    pill,
    {
      x: nextTab.offsetLeft,
      width: nextTab.offsetWidth,
      duration: PILL_DURATION,
      ease: PILL_EASE,
    },
    0,
  );
  switchTl.to(
    prevPanel,
    {
      autoAlpha: 0,
      x: -PANEL_SHIFT * direction,
      duration: PILL_DURATION * 0.45,
      ease: 'power2.in',
    },
    0,
  );
  switchTl.fromTo(
    nextPanel,
    { autoAlpha: 0, x: PANEL_SHIFT * direction },
    {
      autoAlpha: 1,
      x: 0,
      duration: PILL_DURATION * 0.65,
      ease: 'power2.out',
    },
    PILL_DURATION * 0.35,
  );
}

tabs.forEach((tab, idx) => {
  tab.addEventListener('click', () => selectTab(idx, false));
});

document.fonts.ready.then(() => {
  selectTab(0, true);
});

new ResizeObserver(() => {
  snapPill(tabs[activeIndex]);
}).observe(tabList);
