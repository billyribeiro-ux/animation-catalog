/**
 * Split quad slide out: clones the outgoing scene into four CSS-clipped quadrant layers
 * (top-left, top-right, bottom-left, bottom-right), reveals the incoming scene underneath,
 * and slides all four quadrants simultaneously toward their respective corners.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 3.1; // seconds for the four quadrants to slide completely off-screen
const CRACK_DURATION = 0.48; // brief initial fracture beat separating the center crosshairs
const CRACK_OFFSET = 3.2; // percent offset during the initial fracture
const SLIDE_DISTANCE = 54; // percent shift per axis to clear each 50%x50% quadrant cleanly
const INCOMING_SCALE = 1.07; // subtle zoom-down settle on the newly uncovered scene
const EASE = 'power2.inOut'; // slide-out easing curve
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const overlay = document.querySelector('[data-overlay]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const templates = [document.querySelector('#tpl-a'), document.querySelector('#tpl-b')];
const labels = ['Split to South Expanse', 'Split to North Grid'];

const quads = [
  { el: document.querySelector('[data-quad="tl"]'), sx: -1, sy: -1 },
  { el: document.querySelector('[data-quad="tr"]'), sx: 1, sy: -1 },
  { el: document.querySelector('[data-quad="bl"]'), sx: -1, sy: 1 },
  { el: document.querySelector('[data-quad="br"]'), sx: 1, sy: 1 },
];

let current = 0;
let activeTimeline = null;

function mountScene(index) {
  stage.innerHTML = '';
  stage.appendChild(templates[index].content.cloneNode(true));
  label.textContent = labels[index];
}

function transitionToNext() {
  if (activeTimeline) {
    activeTimeline.kill();
    overlay.classList.remove('is-active');
  }

  const outgoingHTML = stage.innerHTML;
  const next = current === 0 ? 1 : 0;

  quads.forEach(({ el }) => {
    el.innerHTML = outgoingHTML;
    gsap.set(el, { xPercent: 0, yPercent: 0, opacity: 1 });
  });
  overlay.classList.add('is-active');

  current = next;
  mountScene(current);
  const incoming = stage.firstElementChild;
  gsap.set(incoming, { scale: INCOMING_SCALE });

  activeTimeline = gsap.timeline({
    onComplete() {
      overlay.classList.remove('is-active');
      quads.forEach(({ el }) => {
        el.innerHTML = '';
      });
      activeTimeline = null;
    },
  });

  // Brief crisp crosshair crack before the four corners pull apart.
  quads.forEach(({ el, sx, sy }) => {
    activeTimeline.to(
      el,
      {
        xPercent: sx * CRACK_OFFSET,
        yPercent: sy * CRACK_OFFSET,
        duration: CRACK_DURATION,
        ease: 'power2.out',
      },
      0,
    );
    activeTimeline.to(
      el,
      {
        xPercent: sx * SLIDE_DISTANCE,
        yPercent: sy * SLIDE_DISTANCE,
        duration: DURATION - CRACK_DURATION,
        ease: EASE,
      },
      CRACK_DURATION,
    );
  });

  activeTimeline.to(
    incoming,
    {
      scale: 1,
      duration: DURATION,
      ease: 'power2.out',
    },
    0,
  );
}

trigger.addEventListener('click', transitionToNext);
mountScene(0);
