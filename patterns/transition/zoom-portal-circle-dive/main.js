/**
 * Glowing circular portal dive transition. As the outgoing viewport zooms forward into the
 * screen center, an incandescent circular portal expands smoothly from radius 0 to full
 * viewport coverage while the incoming world rushes forward through the glowing ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for the full portal dive transition
const OUTGOING_ZOOM = 1.5; // forward zoom scale applied to the outgoing scene during the dive
const INCOMING_START_SCALE = 0.62; // initial scale of the incoming scene seen inside the portal
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const worlds = [...document.querySelectorAll('[data-world]')];
const ring = document.querySelector('[data-ring]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

const LABELS = ['Enter Core Chamber', 'Return to Outer Ridge'];

let current = 0;
let busy = false;

function setResting(activeIndex) {
  const other = (activeIndex + 1) % worlds.length;
  worlds[activeIndex].style.zIndex = '2';
  worlds[activeIndex].style.clipPath = 'none';
  gsap.set(worlds[activeIndex], { scale: 1 });
  worlds[other].style.zIndex = '1';
  worlds[other].style.clipPath = 'circle(0px at 50% 50%)';
  gsap.set(worlds[other], { scale: 1 });
  gsap.set(ring, { opacity: 0, width: 0, height: 0 });
  labelEl.textContent = LABELS[activeIndex];
}

function divePortal() {
  if (busy) return;
  busy = true;

  const next = (current + 1) % worlds.length;
  const outgoing = worlds[current];
  const incoming = worlds[next];
  const maxRadius = Math.hypot(window.innerWidth * 0.5, window.innerHeight * 0.5) + 32;

  outgoing.style.zIndex = '1';
  outgoing.style.clipPath = 'none';
  incoming.style.zIndex = '3';
  incoming.style.clipPath = 'circle(0px at 50% 50%)';

  gsap.set(outgoing, { scale: 1 });
  gsap.set(incoming, { scale: INCOMING_START_SCALE });

  const state = { radius: 0 };

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      setResting(current);
      busy = false;
    },
  });

  tl.to(ring, { opacity: 1, duration: 0.2, ease: 'power1.out' }, 0);
  tl.to(outgoing, { scale: OUTGOING_ZOOM, duration: DURATION, ease: 'power2.in' }, 0);
  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);
  tl.to(
    state,
    {
      radius: maxRadius,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        const r = state.radius;
        incoming.style.clipPath = `circle(${r.toFixed(1)}px at 50% 50%)`;
        const d = `${(r * 2).toFixed(1)}px`;
        ring.style.width = d;
        ring.style.height = d;
      },
    },
    0,
  );
  tl.to(ring, { opacity: 0, duration: 0.3, ease: 'power1.in' }, DURATION - 0.3);
}

setResting(current);
trigger.addEventListener('click', divePortal);
