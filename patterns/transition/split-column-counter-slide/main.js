/**
 * Split column counter slide: slices the outgoing view into six vertical strips that slide
 * alternately upward and downward off-screen to reveal the incoming view underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = 6; // number of vertical counter-sliding strips
const DURATION = 1.65; // seconds for each column strip to travel off-screen
const STAGGER = 0.08; // seconds between successive column starts
const EASE = 'power3.inOut'; // motion curve for the sliding columns
const INCOMING_SCALE = 1.05; // initial subtle scale on the revealed view underneath
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const columnsLayer = document.querySelector('[data-columns]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function buildColumns(outgoingView) {
  columnsLayer.replaceChildren();
  const strips = [];
  for (let i = 0; i < COLUMNS; i++) {
    const strip = document.createElement('div');
    strip.className = 'col-strip';
    strip.style.setProperty('--i', String(i));
    strip.style.left = `calc(${i} * (100% / ${COLUMNS}))`;
    strip.style.width = `calc(100% / ${COLUMNS} + 1px)`;

    const viewport = document.createElement('div');
    viewport.className = 'col-viewport';
    viewport.style.left = `calc(${i} * (-100vw / ${COLUMNS}))`;

    const clone = outgoingView.cloneNode(true);
    clone.removeAttribute('data-view');
    clone.removeAttribute('aria-hidden');
    viewport.appendChild(clone);
    strip.appendChild(viewport);
    columnsLayer.appendChild(strip);
    strips.push(strip);
  }
  return strips;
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
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    currentIndex = nextIndex;
    setActive(currentIndex);
    return;
  }

  busy = true;
  const strips = buildColumns(outgoing);
  columnsLayer.style.visibility = 'visible';

  // Reveal the incoming view underneath immediately behind the intact outgoing strips.
  setActive(nextIndex);
  gsap.set(incoming, { scale: INCOMING_SCALE });

  const tl = gsap.timeline({
    onComplete() {
      currentIndex = nextIndex;
      columnsLayer.style.visibility = 'hidden';
      columnsLayer.replaceChildren();
      gsap.set(incoming, { clearProps: 'transform' });
      busy = false;
    },
  });

  strips.forEach((strip, index) => {
    const direction = index % 2 === 0 ? -104 : 104;
    tl.to(strip, { yPercent: direction, duration: DURATION, ease: EASE }, index * STAGGER);
  });

  tl.to(incoming, { scale: 1, duration: DURATION + STAGGER * (COLUMNS - 1), ease: 'power2.out' }, 0);
}

trigger.addEventListener('click', swap);
