/**
 * Blind slats stagger shift: slices the incoming scene into eight horizontal strips that slide
 * smoothly right-to-left at staggered delays to replace the outgoing view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLATS = 8; // number of horizontal sliding strips
const DURATION = 1.25; // seconds for each horizontal slat to glide across
const STAGGER = 0.11; // seconds between successive slat starts from top to bottom
const EASE = 'power3.inOut'; // pacing curve of each sliding slat
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const slatsLayer = document.querySelector('[data-slats]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function buildSlats(incomingView) {
  slatsLayer.replaceChildren();
  const slats = [];
  for (let i = 0; i < SLATS; i++) {
    const slat = document.createElement('div');
    slat.className = 'slat';
    slat.style.top = `calc(${i} * (100% / ${SLATS}))`;
    slat.style.height = `calc(100% / ${SLATS} + 1px)`;

    const viewport = document.createElement('div');
    viewport.className = 'slat-viewport';
    viewport.style.top = `calc(${i} * (-100vh / ${SLATS}))`;

    const clone = incomingView.cloneNode(true);
    clone.removeAttribute('data-view');
    clone.removeAttribute('aria-hidden');
    viewport.appendChild(clone);
    slat.appendChild(viewport);
    slatsLayer.appendChild(slat);
    slats.push(slat);
  }
  return slats;
}

function setActive(index) {
  views.forEach((view, i) => {
    const active = i === index;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const incoming = views[nextIndex];

  if (reduced) {
    currentIndex = nextIndex;
    setActive(currentIndex);
    return;
  }

  busy = true;
  const slats = buildSlats(incoming);
  slatsLayer.style.visibility = 'visible';

  gsap.set(slats, { xPercent: 102 });

  const tl = gsap.timeline({
    onComplete() {
      currentIndex = nextIndex;
      setActive(currentIndex);
      slatsLayer.style.visibility = 'hidden';
      slatsLayer.replaceChildren();
      busy = false;
    },
  });

  tl.to(slats, {
    xPercent: 0,
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
  });
}

trigger.addEventListener('click', swap);
