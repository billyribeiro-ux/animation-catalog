/**
 * Chromatic zoom flash swap: zooms the outgoing view forward with pre-mounted red and cyan
 * chromatic dispersion channels and a radial prismatic lens flare, then hands off smoothly to
 * the incoming view zooming into sharp focus as the RGB channels converge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.25; // seconds for the outgoing zoom-in push and chromatic split
const IN_DURATION = 1.15; // seconds for the incoming zoom-in arrival and channel convergence
const HANDOFF_AT = 1.05; // seconds when the incoming view enters through the dispersion flare
const OUT_SCALE = 1.44; // zoom factor reached by the outgoing view before handoff
const IN_START_SCALE = 0.78; // starting scale of the incoming view before locking to 1
const CHROMA_SHIFT = 44; // horizontal pixel separation of red and cyan dispersion channels
const FLARE_PEAK_SCALE = 1.45; // peak radial scale of the chromatic dispersion flare
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const ghostRed = document.querySelector('[data-ghost="red"]');
const ghostCyan = document.querySelector('[data-ghost="cyan"]');
const flareRays = document.querySelector('[data-flare-rays]');
const flareRing = document.querySelector('[data-flare-ring]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

// Pre-build the two chromatic channel clones per view once on load to avoid DOM churn mid-click.
const redClones = views.map((view) => {
  const clone = view.cloneNode(true);
  clone.removeAttribute('data-view');
  clone.removeAttribute('aria-hidden');
  clone.style.display = 'none';
  ghostRed.appendChild(clone);
  return clone;
});
const cyanClones = views.map((view) => {
  const clone = view.cloneNode(true);
  clone.removeAttribute('data-view');
  clone.removeAttribute('aria-hidden');
  clone.style.display = 'none';
  ghostCyan.appendChild(clone);
  return clone;
});

function showGhostIndex(index) {
  redClones.forEach((clone, i) => {
    clone.style.display = i === index ? '' : 'none';
  });
  cyanClones.forEach((clone, i) => {
    clone.style.display = i === index ? '' : 'none';
  });
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    return;
  }

  busy = true;
  showGhostIndex(currentIndex);
  incoming.classList.add('is-entering');
  incoming.setAttribute('aria-hidden', 'false');

  [ghostRed, ghostCyan, flareRays, flareRing].forEach((el) => {
    el.style.visibility = 'visible';
  });

  gsap.set(incoming, { scale: IN_START_SCALE, opacity: 0 });
  gsap.set(ghostRed, { scale: 1, x: 0, y: 0, opacity: 0 });
  gsap.set(ghostCyan, { scale: 1, x: 0, y: 0, opacity: 0 });
  gsap.set(flareRays, { scale: 0.25, rotation: -14, opacity: 0 });
  gsap.set(flareRing, { scale: 0.35, opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-entering');
      incoming.classList.add('is-active');
      gsap.set([outgoing, incoming, ghostRed, ghostCyan, flareRays, flareRing], {
        clearProps: 'transform,opacity',
      });
      [ghostRed, ghostCyan, flareRays, flareRing].forEach((el) => {
        el.style.visibility = 'hidden';
      });
      currentIndex = nextIndex;
      busy = false;
    },
  });

  // Phase 1: outgoing zoom push with widening red/cyan chromatic aberration split.
  tl.to(outgoing, { scale: OUT_SCALE, opacity: 0, duration: OUT_DURATION, ease: 'power2.in' }, 0)
    .to(
      ghostRed,
      { scale: OUT_SCALE * 1.1, x: -CHROMA_SHIFT, y: -12, opacity: 0.9, duration: OUT_DURATION * 0.9, ease: 'power2.in' },
      0,
    )
    .to(
      ghostCyan,
      { scale: OUT_SCALE * 0.91, x: CHROMA_SHIFT, y: 12, opacity: 0.9, duration: OUT_DURATION * 0.9, ease: 'power2.in' },
      0,
    );

  // Mid-handoff radial prismatic dispersion flare burst.
  tl.to(flareRays, { scale: FLARE_PEAK_SCALE, rotation: 18, opacity: 0.96, duration: 0.72, ease: 'power2.out' }, 0.48)
    .to(flareRing, { scale: 2.05, opacity: 0.98, duration: 0.72, ease: 'power2.out' }, 0.48)
    .to(flareRays, { scale: FLARE_PEAK_SCALE * 1.4, rotation: 36, opacity: 0, duration: 0.95, ease: 'power2.inOut' }, 1.2)
    .to(flareRing, { scale: 3.4, opacity: 0, duration: 0.85, ease: 'power2.in' }, 1.2);

  // Switch pre-built chromatic channel clones to the incoming scene at the flare peak.
  tl.call(() => showGhostIndex(nextIndex), [], HANDOFF_AT)
    .set(ghostRed, { scale: IN_START_SCALE * 1.16, x: -CHROMA_SHIFT * 1.1, y: -10, opacity: 0.9 }, HANDOFF_AT + 0.01)
    .set(ghostCyan, { scale: IN_START_SCALE * 0.88, x: CHROMA_SHIFT * 1.1, y: 10, opacity: 0.9 }, HANDOFF_AT + 0.01);

  // Phase 2: incoming zoom-in arrival and crisp RGB channel convergence back to zero dispersion.
  tl.to(incoming, { scale: 1, opacity: 1, duration: IN_DURATION, ease: 'power3.out' }, HANDOFF_AT)
    .to(ghostRed, { scale: 1, x: 0, y: 0, opacity: 0, duration: IN_DURATION * 0.95, ease: 'power2.out' }, HANDOFF_AT + 0.02)
    .to(ghostCyan, { scale: 1, x: 0, y: 0, opacity: 0, duration: IN_DURATION * 0.95, ease: 'power2.out' }, HANDOFF_AT + 0.02);
}

trigger.addEventListener('click', swap);
