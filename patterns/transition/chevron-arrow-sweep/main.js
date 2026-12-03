/**
 * Chevron arrow sweep transition.
 *
 * Three nested bold chevron wedges slice left-to-right across the viewport in staggered beats
 * while the incoming scene wipes open directly behind the middle wedge using a matching
 * chevron-edged CSS clip-path.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the full nested chevron slice across the viewport
const EASE = 'power2.inOut'; // sweep velocity curve
const WEDGE_SPACING_VW = 18; // horizontal vw spacing between the three nested chevron blades
const BEVEL_VW = 24; // horizontal depth of the arrow point in vw
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const wedges = [...document.querySelectorAll('[data-wedge]')];
const button = document.querySelector('[data-transition-btn]');

let activeIndex = 0;
let busy = false;

function parkWedges() {
  wedges.forEach((wedge, i) => {
    gsap.set(wedge, { x: `${-65 - i * WEDGE_SPACING_VW}vw` });
  });
}

function setChevronClip(el, edgeVw) {
  const tip = edgeVw + BEVEL_VW;
  el.style.clipPath = `polygon(0% 0%, ${edgeVw.toFixed(2)}vw 0%, ${tip.toFixed(2)}vw 50%, ${edgeVw.toFixed(2)}vw 100%, 0% 100%)`;
}

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = panels[activeIndex];
  const nextIndex = (activeIndex + 1) % panels.length;
  const incoming = panels[nextIndex];

  outgoing.style.zIndex = '1';
  incoming.style.zIndex = '2';
  outgoing.style.clipPath = 'none';
  setChevronClip(incoming, -40);

  const sweep = { leadVw: -65 };
  const totalEnd = 115 + WEDGE_SPACING_VW * (wedges.length - 1);

  gsap.to(sweep, {
    leadVw: totalEnd,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      wedges.forEach((wedge, i) => {
        const pos = sweep.leadVw - i * WEDGE_SPACING_VW;
        gsap.set(wedge, { x: `${pos.toFixed(2)}vw` });
      });
      // Reveal seam stays hidden inside the second wedge's solid body.
      const revealEdge = sweep.leadVw - WEDGE_SPACING_VW + 12;
      setChevronClip(incoming, revealEdge);
    },
    onComplete() {
      incoming.style.clipPath = 'none';
      parkWedges();
      activeIndex = nextIndex;
      button.textContent = activeIndex === 0 ? 'Slice Next Sector' : 'Slice Back · Sector 01';
      busy = false;
    },
  });
}

parkWedges();
button.addEventListener('click', runTransition);
