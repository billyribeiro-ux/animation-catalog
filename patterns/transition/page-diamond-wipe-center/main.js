/**
 * Diamond wipe. The incoming page always sits on top of the current one, clipped to a
 * rotated square (a diamond) that grows from the viewport centre; a champagne rim stays a
 * few pixels ahead of the edge so the expanding diamond reads as a drawn shape. Going back
 * simply lets the diamond contract again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_SECONDS = 2.3; // seconds for the diamond to grow or contract
const RIM_LEAD = 18; // px the rim diamond stays ahead of the page edge
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const rim = document.querySelector('[data-rim]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

let onA = true;
let busy = false;
const clip = { e: 0 };

// A diamond covers the corners of the viewport once its half-extent reaches half the width
// plus half the height; add margin so the final frame is fully covered.
const maxExtent = () => Math.ceil(window.innerWidth / 2 + window.innerHeight / 2) + 48;

function apply() {
  const x = window.innerWidth / 2;
  const y = window.innerHeight / 2;
  const diamond = (e) =>
    `polygon(${x}px ${y - e}px, ${x + e}px ${y}px, ${x}px ${y + e}px, ${x - e}px ${y}px)`;
  viewB.style.clipPath = diamond(clip.e);
  rim.style.clipPath = diamond(clip.e + RIM_LEAD);
}

function play() {
  if (busy) return;
  busy = true;
  const to = onA ? maxExtent() : 0;
  gsap.to(clip, {
    e: to,
    duration: WIPE_SECONDS,
    ease: EASE,
    onUpdate: apply,
    onComplete() {
      busy = false;
      onA = !onA;
      label.textContent = onA ? 'Enter' : 'Return';
      arrow.textContent = onA ? '→' : '←';
    },
  });
}

window.addEventListener('resize', () => {
  if (!busy) {
    clip.e = onA ? 0 : maxExtent();
    apply();
  }
});

apply();
button.addEventListener('click', play);
