/**
 * Vertical accordion with a crisp accent bar. Each row owns a bar that scales onto it from its
 * top edge while the opened panel tweens to its natural height; when another row takes over,
 * the retired bar retracts into its own bottom edge. Titles light up as their row goes active.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 1.6;      // seconds a panel takes to open or close
const BAR_ON = 1.1;    // seconds the accent bar takes to slide onto a row
const BAR_OFF = 0.7;   // seconds the retired bar takes to retract
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-cap]')];
let active = null;

function open(cap) {
  cap.classList.add('active');
  cap.querySelector('.cap-head').setAttribute('aria-expanded', 'true');
  gsap.to(cap.querySelector('.bar'), {
    scaleY: 1,
    transformOrigin: 'top center',
    duration: BAR_ON,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(cap.querySelector('.cap-panel'), { height: 'auto', duration: OPEN, ease: EASE, overwrite: true });
}

function close(cap) {
  cap.classList.remove('active');
  cap.querySelector('.cap-head').setAttribute('aria-expanded', 'false');
  gsap.to(cap.querySelector('.bar'), {
    scaleY: 0,
    transformOrigin: 'bottom center',
    duration: BAR_OFF,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(cap.querySelector('.cap-panel'), { height: 0, duration: OPEN * 0.85, ease: EASE, overwrite: true });
}

rows.forEach((cap) => {
  gsap.set(cap.querySelector('.cap-panel'), { height: 0 });
  cap.querySelector('.cap-head').addEventListener('click', () => {
    if (active === cap) {
      close(cap);
      active = null;
      return;
    }
    if (active) close(active);
    open(cap);
    active = cap;
  });
});
