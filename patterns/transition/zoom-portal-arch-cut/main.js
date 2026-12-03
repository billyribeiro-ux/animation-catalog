/**
 * Zoom portal arch cut transition.
 *
 * An architectural semicircular arch window expands smoothly outward from the center
 * of the viewport using a computed inset clip-path and a synchronized bronze rim until
 * the incoming editorial scene fills the full screen.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_DURATION = 1.85; // seconds for the arch portal to zoom to full viewport
const ZOOM_EASE = 'power2.inOut';
const OUTGOING_ZOOM = 1.09; // subtle forward zoom on the outgoing scene
const INCOMING_START_SCALE = 1.16; // initial scale of the incoming scene inside the arch
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const rim = document.querySelector('[data-rim]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

let activeIndex = 0;
let busy = false;

gsap.set(views[0], { zIndex: 2, clipPath: 'none', scale: 1 });
gsap.set(views[1], { zIndex: 1, clipPath: 'inset(50% 50% 50% 50%)', scale: 1 });

function applyArch(view, progress) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Expand from a narrow central architectural arch to slightly beyond viewport edges
  // so the semicircular top corners clear the screen cleanly.
  const archW = (0.08 + progress * 1.32) * vw;
  const archH = (0.14 + progress * 1.44) * vh;

  const sidePx = Math.max(0, (vw - archW) / 2);
  const topPx = Math.max(0, (vh - archH) / 2);
  const bottomPx = Math.max(0, (vh - archH) / 2);
  const radius = Math.max(0, (archW / 2) * (1 - Math.max(0, (progress - 0.72) / 0.28)));

  view.style.clipPath = `inset(${topPx.toFixed(1)}px ${sidePx.toFixed(1)}px ${bottomPx.toFixed(1)}px ${sidePx.toFixed(1)}px round ${radius.toFixed(1)}px ${radius.toFixed(1)}px 0px 0px)`;

  // Sync the illuminated arch rim directly with the portal window.
  rim.style.left = `${sidePx.toFixed(1)}px`;
  rim.style.top = `${topPx.toFixed(1)}px`;
  rim.style.width = `${Math.min(vw, archW).toFixed(1)}px`;
  rim.style.height = `${Math.min(vh, archH).toFixed(1)}px`;
  rim.style.borderRadius = `${radius.toFixed(1)}px ${radius.toFixed(1)}px 0px 0px`;
  rim.style.opacity = progress < 0.85 ? String(Math.min(1, progress * 4)) : String(Math.max(0, (1 - progress) / 0.15));
}

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  gsap.set(currentView, { zIndex: 2, scale: 1, clipPath: 'none' });
  gsap.set(nextView, { zIndex: 5, scale: INCOMING_START_SCALE });

  const portal = { progress: 0 };
  applyArch(nextView, 0);

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(nextView, { zIndex: 2, clipPath: 'none', scale: 1 });
      gsap.set(currentView, { zIndex: 1, clipPath: 'inset(50% 50% 50% 50%)', scale: 1 });
      rim.style.opacity = '0';
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Enter Courtyard' : 'Return Loggia';
      busy = false;
    },
  });

  tl.to(portal, {
    progress: 1,
    duration: ZOOM_DURATION,
    ease: ZOOM_EASE,
    onUpdate: () => applyArch(nextView, portal.progress),
  }, 0);

  tl.to(currentView, { scale: OUTGOING_ZOOM, duration: ZOOM_DURATION, ease: 'power2.in' }, 0);
  tl.to(nextView, { scale: 1, duration: ZOOM_DURATION, ease: 'power2.out' }, 0);
}

trigger.addEventListener('click', runTransition);
