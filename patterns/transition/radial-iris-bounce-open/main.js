/**
 * Radial iris bounce-open transition.
 *
 * Expands a circular CSS clip-path from the viewport center in two linked beats: a springy
 * overshoot bloom to mid-viewport using back.out, followed by a full expansion to half the
 * viewport diagonal so the spring bounce is clearly visible before the incoming view locks in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOUNCE_RADIUS = 0.54; // fraction of half-diagonal reached by the visible spring overshoot
const BOUNCE_DURATION = 1.05; // seconds for the springy mid-frame iris bloom
const BOUNCE_OVERSHOOT = 2.4; // back.out overshoot strength for the spring feel
const FINISH_DURATION = 0.95; // seconds to bloom from the bounce beat to full viewport coverage
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const ring = document.querySelector('[data-ring]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const editionLabel = document.querySelector('[data-edition]');

const iris = { radius: 0 };
let activeIndex = 0;
let animating = false;

gsap.set(views[0], { zIndex: 2, autoAlpha: 1, clipPath: 'none' });
gsap.set(views[1], { zIndex: 1, autoAlpha: 0, clipPath: 'circle(0px at 50% 50%)' });

function halfDiagonal() {
  return Math.hypot(window.innerWidth / 2, window.innerHeight / 2) * 1.04;
}

function renderIris(incoming) {
  const maxR = halfDiagonal();
  const r = Math.max(0, iris.radius);
  incoming.style.clipPath = `circle(${r.toFixed(1)}px at 50% 50%)`;

  const scale = Math.max(0.01, (r * 2) / 400);
  const progress = Math.min(1, r / maxR);
  ring.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
  ring.style.opacity = String(Math.max(0, 1 - Math.pow(progress, 3)));
}

function runIrisBounce() {
  if (animating) return;
  animating = true;

  const outgoing = views[activeIndex];
  const nextIndex = (activeIndex + 1) % views.length;
  const incoming = views[nextIndex];
  const inImg = incoming.querySelector('img');
  const maxR = halfDiagonal();

  gsap.set(outgoing, { zIndex: 1, autoAlpha: 1, clipPath: 'none' });
  gsap.set(incoming, { zIndex: 3, autoAlpha: 1 });
  gsap.set(inImg, { scale: 1.1 });

  iris.radius = 0;
  renderIris(incoming);

  editionLabel.textContent = nextIndex === 0 ? 'Series 01 — Boreal' : 'Series 02 — Helios';
  btnLabel.textContent = nextIndex === 0 ? 'Spring Open Helios' : 'Spring Open Boreal';
  trigger.classList.toggle('is-coral', nextIndex === 1);

  const tl = gsap.timeline({
    onComplete() {
      incoming.style.clipPath = 'none';
      ring.style.opacity = '0';
      gsap.set(incoming, { zIndex: 2 });
      gsap.set(outgoing, { zIndex: 1, autoAlpha: 0 });
      activeIndex = nextIndex;
      animating = false;
    },
  });

  tl.to(
    iris,
    {
      radius: maxR * BOUNCE_RADIUS,
      duration: BOUNCE_DURATION,
      ease: `back.out(${BOUNCE_OVERSHOOT})`,
      onUpdate: () => renderIris(incoming),
    },
    0
  )
    .to(
      iris,
      {
        radius: maxR,
        duration: FINISH_DURATION,
        ease: 'power2.inOut',
        onUpdate: () => renderIris(incoming),
      },
      BOUNCE_DURATION
    )
    .to(
      inImg,
      {
        scale: 1,
        duration: BOUNCE_DURATION + FINISH_DURATION,
        ease: 'back.out(1.4)',
      },
      0
    );
}

trigger.addEventListener('click', runIrisBounce);
