/**
 * Mobile tab bar with a gliding notch. A circular indicator rides beneath the icon row and
 * glides to whichever tab is selected, while the active icon darkens, lifts slightly and
 * shrinks back into the notch. Slot geometry is measured from the bar's own width, so the
 * pattern survives any phone width.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NOTCH = 52; // diameter of the circular indicator, px
const GLIDE = 1.7; // seconds the notch takes to cross the bar
const EASE = 'power3.inOut'; // curve of the glide
const LIFT = 3; // px the active icon lifts into the notch
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-tabbar]');
const notch = document.querySelector('[data-notch]');
const tabs = [...bar.querySelectorAll('.tab')];

let slot = 0; // px width of one tab slot
let active = 0;

function slotX(index) {
  return index * slot + (slot - NOTCH) / 2;
}

function setActive(index, animate = true) {
  active = index;
  const duration = animate ? GLIDE : 0;
  gsap.to(notch, { x: slotX(index), duration, ease: EASE, overwrite: 'auto' });
  tabs.forEach((tab, i) => {
    tab.classList.toggle('on', i === index);
    const svg = tab.querySelector('svg');
    gsap.to(svg, {
      y: i === index ? -LIFT : 0,
      scale: i === index ? 1.08 : 1,
      duration: animate ? GLIDE * 0.7 : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

function measure() {
  slot = bar.clientWidth / tabs.length;
  gsap.set(notch, { x: slotX(active) });
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => setActive(index));
});

window.addEventListener('resize', measure);

measure();
setActive(0, false);
