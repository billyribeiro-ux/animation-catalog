/**
 * Circular Progress Floating Action Button.
 *
 * Maps document scroll progress onto an SVG circle's `stroke-dashoffset` so the ring fills
 * clockwise around the button, and toggles an animated chapter jump sheet on click.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADIUS = 36; // SVG circle radius matching viewBox 82×82
const SCRUB = 0.2; // seconds of smoothing on the ring fill
const SHEET_DURATION = 0.34; // seconds for the popover sheet open/close motion
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const fab = document.querySelector('[data-fab]');
const fabPct = document.querySelector('[data-fab-pct]');
const fabSub = document.querySelector('[data-fab-sub]');
const sheet = document.querySelector('[data-sheet]');
const sheetPct = document.querySelector('[data-sheet-pct]');
const sheetLinks = document.querySelector('[data-sheet-links]');
const backTopBtn = document.querySelector('[data-back-top]');
const sections = gsap.utils.toArray('[data-section]');

const circumference = 2 * Math.PI * RING_RADIUS;
ring.setAttribute('stroke-dasharray', `${circumference.toFixed(2)}`);
ring.setAttribute('stroke-dashoffset', `${circumference.toFixed(2)}`);

const buttons = sections.map((section, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sheet-link';
  btn.innerHTML = `<span>${section.dataset.section}</span><span>&#8599;</span>`;
  btn.addEventListener('click', () => {
    setOpen(false);
    window.scrollTo({ top: section.offsetTop - 24, behavior: 'smooth' });
  });
  sheetLinks.appendChild(btn);
  return btn;
});

function setActiveChapter(index) {
  buttons.forEach((btn, i) => btn.classList.toggle('is-active', i === index));
}

sections.forEach((section, index) => {
  ScrollTrigger.create({
    trigger: section,
    start: 'top 55%',
    end: 'bottom 45%',
    onEnter: () => setActiveChapter(index),
    onEnterBack: () => setActiveChapter(index),
  });
});

const meter = { progress: 0 };

gsap.to(meter, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    const offset = circumference * (1 - meter.progress);
    ring.setAttribute('stroke-dashoffset', offset.toFixed(2));
    const label = `${Math.round(meter.progress * 100)}%`;
    fabPct.textContent = label;
    sheetPct.textContent = label;
  },
});

let isOpen = false;
gsap.set(sheet, { autoAlpha: 0, y: 12, scale: 0.94 });

function setOpen(next) {
  isOpen = next;
  fab.setAttribute('aria-expanded', String(isOpen));
  fabSub.textContent = isOpen ? 'Close' : 'Menu';
  gsap.to(sheet, {
    autoAlpha: isOpen ? 1 : 0,
    y: isOpen ? 0 : 12,
    scale: isOpen ? 1 : 0.94,
    duration: SHEET_DURATION,
    ease: isOpen ? 'power3.out' : 'power2.in',
    overwrite: true,
  });
}

fab.addEventListener('click', () => setOpen(!isOpen));
backTopBtn.addEventListener('click', () => {
  setOpen(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) setOpen(false);
});

setActiveChapter(0);
