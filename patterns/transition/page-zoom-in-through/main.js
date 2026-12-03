/**
 * Zoom-in-through page transition.
 * The outgoing page scales aggressively toward and past the viewer around its optical center
 * while the incoming page emerges through an expanding central aperture clip-path and scales
 * forward from depth into full-frame focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the full zoom-through passage
const OUTGOING_SCALE = 3.8; // final scale of the outgoing page as it rushes past the viewer
const INCOMING_START_SCALE = 0.56; // initial scale of the next page emerging through the portal
const PORTAL_INSET_Y = 26; // starting top/bottom clip inset (%) matching the central aperture
const PORTAL_INSET_X = 33; // starting left/right clip inset (%) matching the central aperture
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const ring = document.querySelector('[data-ring]');

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = views[activeIndex];
  const nextIndex = (activeIndex + 1) % views.length;
  const incoming = views[nextIndex];
  const outgoingBg = nextIndex === 0 ? '#f4efe4' : '#0d1412';
  const incomingBg = nextIndex === 0 ? '#0d1412' : '#f4efe4';

  // Position outgoing beneath the clipped incoming portal so incoming punches straight through its center.
  gsap.set(outgoing, { zIndex: 2, scale: 1, opacity: 1, visibility: 'visible' });
  gsap.set(incoming, {
    zIndex: 4,
    visibility: 'visible',
    pointerEvents: 'none',
    scale: INCOMING_START_SCALE,
    opacity: 0.15,
    clipPath: `inset(${PORTAL_INSET_Y}% ${PORTAL_INSET_X}% ${PORTAL_INSET_Y}% ${PORTAL_INSET_X}% round 6px)`,
  });
  gsap.set(ring, {
    scale: 1,
    opacity: 0.9,
    borderColor: nextIndex === 1 ? 'rgba(228, 165, 90, 0.85)' : 'rgba(184, 93, 25, 0.85)',
  });

  document.documentElement.style.background = outgoingBg;
  document.body.style.background = outgoingBg;

  const clip = { y: PORTAL_INSET_Y, x: PORTAL_INSET_X, r: 6 };
  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(outgoing, {
        clearProps: 'transform,opacity,zIndex,visibility,clipPath',
      });
      gsap.set(incoming, {
        clearProps: 'transform,opacity,zIndex,clipPath,pointerEvents,visibility',
      });
      gsap.set(ring, { opacity: 0, scale: 1 });
      document.documentElement.style.background = incomingBg;
      document.body.style.background = incomingBg;
      activeIndex = nextIndex;
      busy = false;
    },
  });

  // Outgoing page rushes toward the viewer around the optical center.
  tl.to(
    outgoing,
    {
      scale: OUTGOING_SCALE,
      duration: DURATION * 0.92,
      ease: EASE,
    },
    0
  );
  tl.to(
    outgoing,
    {
      opacity: 0,
      duration: DURATION * 0.45,
      ease: 'power2.in',
    },
    DURATION * 0.48
  );

  // Expanding aperture guide ring traces the portal opening as it sweeps past the screen edges.
  tl.to(
    ring,
    {
      scale: 3.6,
      opacity: 0,
      duration: DURATION * 0.78,
      ease: EASE,
    },
    0
  );

  // Incoming page opens through the central portal window and zooms forward into focus.
  tl.to(
    clip,
    {
      y: 0,
      x: 0,
      r: 0,
      duration: DURATION * 0.82,
      ease: EASE,
      onUpdate() {
        incoming.style.clipPath = `inset(${clip.y.toFixed(2)}% ${clip.x.toFixed(2)}% ${clip.y.toFixed(2)}% ${clip.x.toFixed(2)}% round ${clip.r.toFixed(1)}px)`;
      },
    },
    DURATION * 0.08
  );
  tl.to(
    incoming,
    {
      scale: 1,
      opacity: 1,
      duration: DURATION * 0.92,
      ease: 'power3.out',
    },
    DURATION * 0.08
  );
}

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
