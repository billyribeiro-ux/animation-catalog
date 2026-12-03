/**
 * Tab underline slide. A 2px accent underline lives under the active tab and travels the rail
 * to whichever tab is clicked, easing in and out over the row, while the panel copy crossfades
 * beneath it. Click any tab; the underline finds it from anywhere.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 2.1; // seconds the underline takes to travel
const EASE = 'power1.inOut';
const OUT_DURATION = 0.5; // seconds for the outgoing panel to leave
const IN_DURATION = 0.95; // seconds for the incoming panel to settle
const IN_DELAY = 0.3; // seconds before the incoming panel starts
const TRAVEL = 26; // px panels rise and fall while crossfading
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const panels = [...document.querySelectorAll('.panel')];
const underline = document.querySelector('[data-underline]');
let active = 0;

const placeUnderline = (index) => {
  const tab = tabs[index];
  gsap.set(underline, { x: tab.offsetLeft, width: tab.offsetWidth });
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
  gsap.to(underline, { x: tabs[index].offsetLeft, width: tabs[index].offsetWidth, duration: SLIDE, ease: EASE, overwrite: 'auto' });
  gsap.to(leaving, { autoAlpha: 0, y: -TRAVEL * 0.6, duration: OUT_DURATION, ease: 'power2.in', overwrite: 'auto' });
  gsap.fromTo(entering, { autoAlpha: 0, y: TRAVEL }, { autoAlpha: 1, y: 0, duration: IN_DURATION, delay: IN_DELAY, ease: 'power3.out', overwrite: 'auto' });
};

tabs.forEach((tab, index) => tab.addEventListener('click', () => switchTo(index)));

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });
placeUnderline(0);
document.fonts.ready.then(() => placeUnderline(active));
window.addEventListener('resize', () => placeUnderline(active));
