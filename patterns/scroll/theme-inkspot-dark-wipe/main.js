/**
 * Inkspot dark-mode wipe.
 *
 * Every section keeps two editions: the printed light panel, and a cloned dark twin
 * absolutely positioned over it, clipped by a circle of radius r anchored at the fixed
 * toggle button. Scroll progress eases r from zero to a corner-sealing maximum, so the
 * dark palette floods the page outward from the toggle point as the reader descends.
 * Circle coordinates are converted from viewport space into each twin's own box every
 * update, so the inkspot stays anchored to the toggle while the sections travel.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const POINT = { x: 0.79, y: 0.145 }; // toggle position in viewport fractions; the ink origin
const MAXR_PAD = 0.98; // fraction of the viewport diagonal the full flood reaches
// ---------------------------------------------------------------------------------------------

// Clone each panel into a dark twin wrapped in a relatively-positioned duo.
const panels = gsap.utils.toArray('[data-panel]');
panels.forEach((panel) => {
  const twin = panel.cloneNode(true);
  twin.removeAttribute('data-panel');
  twin.classList.add('twin');
  twin.setAttribute('aria-hidden', 'true');
  const duo = document.createElement('div');
  duo.className = 'duo';
  panel.replaceWith(duo);
  duo.append(panel, twin);
});

const twins = gsap.utils.toArray('.twin');
const read = document.querySelector('[data-ink-read]');

let progress = 0;
let shownInk = -1;

function apply() {
  const e = progress * progress * (3 - 2 * progress);
  const r = e * Math.hypot(window.innerWidth, window.innerHeight) * MAXR_PAD;
  const cx = window.innerWidth * POINT.x;
  const cyViewport = window.innerHeight * POINT.y;

  twins.forEach((twin) => {
    const top = twin.getBoundingClientRect().top;
    twin.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${(cyViewport - top).toFixed(1)}px)`;
  });

  const ink = Math.round(e * 100);
  if (ink !== shownInk) {
    shownInk = ink;
    read.textContent = `ink ${String(ink).padStart(3, '0')}`;
  }
}

ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    apply();
  },
});

apply();
window.addEventListener('resize', apply);
