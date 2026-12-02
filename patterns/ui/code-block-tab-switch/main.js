/**
 * Code block tab switch: glides an active pill indicator across the tab bar while
 * sliding a horizontal track of syntax-highlighted code panels into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.5; // seconds for the code track and indicator to switch
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const indicator = document.querySelector('[data-indicator]');
const track = document.querySelector('[data-track]');

let activeIndex = 0;

function positionIndicator(index, animate = true) {
  const tab = tabs[index];
  const vars = { x: tab.offsetLeft, width: tab.offsetWidth };
  if (!animate) {
    gsap.set(indicator, vars);
    return;
  }
  gsap.to(indicator, { ...vars, duration: SLIDE_DURATION * 0.75, ease: EASE });
}

function selectTab(index, animate = true) {
  activeIndex = index;
  tabs.forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
    btn.setAttribute('aria-selected', String(i === index));
  });
  positionIndicator(index, animate);

  const xPercent = -(index * (100 / tabs.length));
  if (!animate) {
    gsap.set(track, { xPercent });
    return;
  }
  gsap.killTweensOf(track);
  gsap.to(track, { xPercent, duration: SLIDE_DURATION, ease: EASE });
}

tabs.forEach((btn) => {
  btn.addEventListener('click', () => selectTab(Number(btn.dataset.tab), true));
});

window.addEventListener('resize', () => positionIndicator(activeIndex, false));
selectTab(0, false);
