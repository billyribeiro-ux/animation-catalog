/**
 * Spiral vortex spin. The outgoing page spins up and shrinks into the centre of the screen
 * (an accelerating ease, like something pulled down a plughole), then the incoming page
 * blooms outward from the same point with a counter-rotation and a soft overshoot. Works in
 * both directions: the button on each view hands over to the other.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK = 1.05; // seconds the outgoing page takes to spin into the centre
const BLOOM = 1.0; // seconds the incoming page takes to bloom outward
const TURNS = 520; // degrees the outgoing page spins while shrinking
const COUNTER = -140; // degrees the incoming page unwinds from as it blooms
const OVERSHOOT = 1.35; // back.out strength of the bloom
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  const out = dir > 0 ? viewA : viewB;
  const inn = dir > 0 ? viewB : viewA;
  gsap.set(out, { pointerEvents: 'none' });
  gsap
    .timeline({
      onComplete: () => {
        busy = false;
        gsap.set(inn, { pointerEvents: 'auto' });
      },
    })
    .to(out, { scale: 0, rotation: TURNS * dir, duration: SHRINK, ease: 'power3.in' }, 0)
    .set(out, { visibility: 'hidden' })
    .set(inn, { visibility: 'visible' })
    .fromTo(
      inn,
      { scale: 0, rotation: COUNTER * dir },
      {
        scale: 1,
        rotation: 0,
        duration: BLOOM,
        ease: `back.out(${OVERSHOOT})`,
        immediateRender: false,
      }
    );
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
