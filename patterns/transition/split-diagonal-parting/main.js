/**
 * Split diagonal parting: the outgoing view is cut into two triangular halves along the
 * corner-to-corner 45-degree diagonal; on trigger they slide apart toward opposite corners
 * along the cut, revealing the underlying view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // seconds for the two halves to slide fully off screen
const EASE = 'power2.inOut'; // parting curve: steady opening through mid-flight
const STAGGER = 0.08; // seconds the lower-right half lags the upper-left
const TRAVEL = 0.56; // viewport-widths each half travels to clear its opposite corner
const EDGE_GLOW = 0.92; // peak opacity of the seam highlight while parting
// ---------------------------------------------------------------------------------------------

const incoming = document.querySelector('[data-incoming]');
const copy = document.querySelector('[data-copy]');
const layer = document.querySelector('[data-part-layer]');
const triTL = document.querySelector('[data-tri="tl"]');
const triBR = document.querySelector('[data-tri="br"]');
const edgeTL = document.querySelector('[data-edge="tl"]');
const edgeBR = document.querySelector('[data-edge="br"]');
const outgoingCopy = document.querySelector('[data-outgoing-copy]');
const topbar = document.querySelector('[data-topbar]');
const roomLabel = document.querySelector('[data-room-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const META = [
  { dark: false, bg: '#f2ede3', room: 'Room 01 · Daylight Studio', label: 'Part the room' },
  { dark: true, bg: '#231527', room: 'Room 02 · Plum Salon', label: 'Close the room' },
];

let showingIncoming = false;
let busy = false;

function runPart() {
  if (busy) return;
  busy = true;
  const toIncoming = !showingIncoming;

  if (toIncoming) {
    // Part the outgoing halves: copy fades, triangles slide toward opposite corners.
    gsap.set(incoming, { visibility: 'visible', opacity: 1 });
    gsap.set(layer, { visibility: 'visible', opacity: 1 });
    gsap.set([triTL, triBR], { x: 0, y: 0 });
    gsap.set(copy, { opacity: 0, y: 26 });

    const tl = gsap.timeline({
      onComplete() {
        showingIncoming = true;
        busy = false;
        gsap.set(layer, { visibility: 'hidden', opacity: 0 });
        gsap.set(outgoingCopy, { visibility: 'hidden', opacity: 1 });
      },
    });

    tl.to(outgoingCopy, { opacity: 0, duration: 0.3, ease: 'power2.in' }, 0);
    tl.to(edgeTL, { opacity: EDGE_GLOW, duration: 0.45, ease: 'power2.out' }, 0.05);
    tl.to(edgeBR, { opacity: EDGE_GLOW, duration: 0.45, ease: 'power2.out' }, 0.12);
    tl.to(triTL, { xPercent: -TRAVEL * 100, yPercent: -TRAVEL * 100, duration: DURATION, ease: EASE }, 0.08);
    tl.to(triBR, { xPercent: TRAVEL * 100, yPercent: TRAVEL * 100, duration: DURATION, ease: EASE }, 0.08 + STAGGER);
    tl.to([edgeTL, edgeBR], { opacity: 0, duration: 0.4, ease: 'power2.in' }, DURATION * 0.65);
    tl.to(copy, { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' }, DURATION * 0.28);
    tl.call(() => {
      topbar.classList.toggle('is-dark', META[1].dark);
      trigger.classList.toggle('is-dark', META[1].dark);
      roomLabel.textContent = META[1].room;
      triggerLabel.textContent = META[1].label;
    }, [], DURATION * 0.45);
  } else {
    // Restore: triangles slide back in from the corners and re-cover the screen.
    gsap.set(incoming, { opacity: 1 });
    gsap.set(layer, { visibility: 'visible', opacity: 1 });
    gsap.set(outgoingCopy, { visibility: 'visible', opacity: 0 });

    const tl = gsap.timeline({
      onComplete() {
        showingIncoming = false;
        busy = false;
        gsap.set(incoming, { visibility: 'hidden', opacity: 0 });
        gsap.set(copy, { opacity: 1, y: 0 });
      },
    });

    tl.to(copy, { opacity: 0, duration: 0.3, ease: 'power2.in' }, 0);
    tl.fromTo(triTL, { xPercent: -TRAVEL * 100, yPercent: -TRAVEL * 100 }, { xPercent: 0, yPercent: 0, duration: DURATION, ease: EASE }, 0.08);
    tl.fromTo(triBR, { xPercent: TRAVEL * 100, yPercent: TRAVEL * 100 }, { xPercent: 0, yPercent: 0, duration: DURATION, ease: EASE }, 0.08 + STAGGER);
    tl.to(outgoingCopy, { opacity: 1, duration: 0.7, ease: 'power3.out' }, DURATION * 0.6);
    tl.call(() => {
      topbar.classList.toggle('is-dark', META[0].dark);
      trigger.classList.toggle('is-dark', META[0].dark);
      roomLabel.textContent = META[0].room;
      triggerLabel.textContent = META[0].label;
    }, [], DURATION * 0.5);
  }
}

gsap.set(copy, { opacity: 1 });
trigger.addEventListener('click', runPart);
