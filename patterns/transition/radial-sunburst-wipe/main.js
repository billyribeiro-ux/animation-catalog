/**
 * Radial sunburst wipe: twelve radial wedges widen simultaneously from the viewport center
 * via a polygon clip-path to unveil the incoming scene with subtle rotational drift.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WEDGES = 12; // number of radial sunburst wedges
const DURATION = 2.05; // seconds for the wedges to widen from rays to full cover
const EASE = 'power2.inOut'; // pacing curve of the sunburst wipe
const SPIN_DEG = 18; // degrees the sunburst rotates as the wedges widen
const INCOMING_SCALE = 1.06; // initial scale on the unveiled incoming scene
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const core = document.querySelector('[data-core]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function sunburstPolygon(progress) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const radius = Math.hypot(cx, cy) * 1.18;
  const sector = (Math.PI * 2) / WEDGES;
  const half = (sector * 0.5 + 0.006) * Math.max(0.001, progress);
  const spin = (1 - progress) * ((SPIN_DEG * Math.PI) / 180);

  const points = [];
  for (let i = 0; i < WEDGES; i++) {
    const angle = i * sector - Math.PI * 0.5 + spin;
    const a1 = angle - half;
    const a2 = angle + half;
    points.push(
      `${cx.toFixed(1)}px ${cy.toFixed(1)}px`,
      `${(cx + Math.cos(a1) * radius).toFixed(1)}px ${(cy + Math.sin(a1) * radius).toFixed(1)}px`,
      `${(cx + Math.cos(a2) * radius).toFixed(1)}px ${(cy + Math.sin(a2) * radius).toFixed(1)}px`,
    );
  }
  return `polygon(${points.join(', ')})`;
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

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

  const state = { progress: 0 };
  incoming.style.clipPath = sunburstPolygon(0);
  gsap.set(incoming, { scale: INCOMING_SCALE });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-current');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      incoming.style.clipPath = '';
      gsap.set([incoming, core], { clearProps: 'transform,opacity' });
      currentIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(
    state,
    {
      progress: 1,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        incoming.style.clipPath = sunburstPolygon(state.progress);
      },
    },
    0,
  )
    .to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
    .fromTo(core, { opacity: 0, scale: 0.25 }, { opacity: 0.9, scale: 1.35, duration: DURATION * 0.45, ease: 'power2.out' }, 0)
    .to(core, { opacity: 0, scale: 2.2, duration: DURATION * 0.45, ease: 'power2.in' }, DURATION * 0.45);
}

trigger.addEventListener('click', swap);
