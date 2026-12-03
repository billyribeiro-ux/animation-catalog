/**
 * Tabs pill morph. A pill highlight sits behind the active tab in a rounded tab bar and
 * morphs — width and position together — to whichever tab is clicked, so a short label hands
 * over to a long one with one fluid move. Panel content crossfades beneath the bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 2.2; // seconds the pill takes to morph across
const EASE = 'power1.inOut';
const OUT_DURATION = 0.45; // seconds for the outgoing panel to leave
const IN_DURATION = 0.9; // seconds for the incoming panel to settle
const IN_DELAY = 0.26; // seconds before the incoming panel starts
const TRAVEL = 22; // px panels rise and fall while crossfading
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('.panel')];
const pill = document.querySelector('[data-pill]');
let active = 0;

const placePill = (index) => {
  const tab = tabs[index];
  gsap.set(pill, { x: tab.offsetLeft, width: tab.offsetWidth });
};

const switchTo = (index) => {
  if (index === active) return;
  const leaving = panels[active];
  const entering = panels[index];
  active = index;
  tabs.forEach((tab, i) => {
    tab.classList.toggle('is-active', i === index);
    tab.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
  gsap.to(pill, { x: tabs[index].offsetLeft, width: tabs[index].offsetWidth, duration: SLIDE, ease: EASE, overwrite: 'auto' });
  gsap.to(leaving, { autoAlpha: 0, y: -TRAVEL * 0.6, duration: OUT_DURATION, ease: 'power2.in', overwrite: 'auto' });
  gsap.fromTo(entering, { autoAlpha: 0, y: TRAVEL }, { autoAlpha: 1, y: 0, duration: IN_DURATION, delay: IN_DELAY, ease: 'power3.out', overwrite: 'auto' });
};

tabs.forEach((tab, index) => tab.addEventListener('click', () => switchTo(index)));

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });
placePill(0);
document.fonts.ready.then(() => placePill(active));
window.addEventListener('resize', () => placePill(active));
