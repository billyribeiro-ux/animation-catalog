/**
 * Perspective tilt fall away: tilts the outgoing view backward into negative Z-depth as it drops
 * away, while the incoming view rises cleanly forward into the foreground plane.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FALL_DURATION = 1.75; // seconds for the outgoing scene to tilt back and drop away
const RISE_DURATION = 1.5; // seconds for the incoming scene to rise cleanly forward
const OVERLAP_DELAY = 0.68; // seconds after start when the incoming view begins rising
const TILT_DEG = 42; // backward X-axis tilt in degrees for the outgoing view
const FALL_Z = -340; // Z-depth recession in pixels as the outgoing view falls away
const FALL_Y_PERCENT = 18; // downward drift in percent as the outgoing view recedes
const RISE_Y_PERCENT = 104; // starting vertical offset in percent for the incoming view
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];
  const outgoingShade = outgoing.querySelector('[data-shade]');

  if (reduced) {
    outgoing.classList.remove('is-current');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-current');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    return;
  }

  busy = true;
  incoming.classList.add('is-incoming');
  incoming.setAttribute('aria-hidden', 'false');

  gsap.set(outgoing, { transformOrigin: '50% 84%', z: 0, rotateX: 0, yPercent: 0, scale: 1, borderRadius: 0 });
  gsap.set(incoming, {
    transformOrigin: '50% 100%',
    yPercent: RISE_Y_PERCENT,
    z: -160,
    rotateX: -10,
    scale: 0.94,
    borderRadius: 20,
    opacity: 1,
  });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-current');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      gsap.set([outgoing, incoming, outgoingShade], { clearProps: 'transform,opacity,borderRadius,transformOrigin' });
      currentIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(
    outgoing,
    {
      rotateX: TILT_DEG,
      z: FALL_Z,
      yPercent: FALL_Y_PERCENT,
      scale: 0.82,
      borderRadius: 24,
      duration: FALL_DURATION,
      ease: 'power2.inOut',
    },
    0,
  )
    .to(outgoing, { opacity: 0.15, duration: FALL_DURATION * 0.45, ease: 'power2.in' }, FALL_DURATION * 0.55)
    .to(outgoingShade, { opacity: 0.36, duration: FALL_DURATION, ease: 'power2.inOut' }, 0)
    .to(
      incoming,
      {
        yPercent: 0,
        z: 0,
        rotateX: 0,
        scale: 1,
        borderRadius: 0,
        duration: RISE_DURATION,
        ease: 'power2.inOut',
      },
      OVERLAP_DELAY,
    );
}

trigger.addEventListener('click', swap);
