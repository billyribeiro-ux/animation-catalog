/**
 * Venetian slat opacity wipe: ten clipped vertical slices of the incoming view crossfade
 * opacity from 0 to 1 in a crisp left-to-right staggered wave over the outgoing view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of vertical slats spanning the viewport
const SLAT_DURATION = 0.95; // seconds each slat takes to crossfade in
const STAGGER = 0.12; // seconds between consecutive slats from left to right
const EASE = 'power2.inOut';
const SEAM_OPACITY = 0.35; // visibility of thin architectural louver seams mid-wipe
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-stage]');
const seams = document.querySelector('[data-seams]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Next · Meridian Archive', 'Return · Solstice Pavilion'];
let current = 0;
let busy = false;

seams.style.gridTemplateColumns = `repeat(${SLAT_COUNT}, 1fr)`;
for (let i = 0; i < SLAT_COUNT; i++) {
  seams.appendChild(document.createElement('span'));
}

function buildSlats(targetView) {
  stage.innerHTML = '';
  const step = 100 / SLAT_COUNT;
  const slats = [];
  for (let i = 0; i < SLAT_COUNT; i++) {
    const slat = document.createElement('div');
    slat.className = 'slat';
    const left = (i * step).toFixed(4);
    const right = (100 - (i + 1) * step).toFixed(4);
    slat.style.clipPath = `inset(0 ${right}% 0 ${left}%)`;

    const clone = targetView.cloneNode(true);
    clone.classList.add('is-active');
    clone.removeAttribute('data-view');
    slat.appendChild(clone);
    stage.appendChild(slat);
    slats.push(slat);
  }
  return slats;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const incoming = views[next];
  const outgoing = views[current];
  const slats = buildSlats(incoming);
  const totalDuration = SLAT_DURATION + (SLAT_COUNT - 1) * STAGGER;

  gsap.set(stage, { visibility: 'visible' });
  gsap.set(slats, { opacity: 0 });
  gsap.set(seams, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(stage, { visibility: 'hidden' });
      stage.innerHTML = '';
      current = next;
      label.textContent = LABELS[current];
      busy = false;
    },
  });

  tl.to(seams, { opacity: SEAM_OPACITY, duration: 0.25, ease: 'power1.out' }, 0)
    .to(
      slats,
      {
        opacity: 1,
        duration: SLAT_DURATION,
        ease: EASE,
        stagger: { each: STAGGER, from: 'start' },
      },
      0
    )
    .to(seams, { opacity: 0, duration: 0.35, ease: 'power1.in' }, Math.max(0.2, totalDuration - 0.35));
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
