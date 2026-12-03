/**
 * Hero clip curtain out.
 * A full-viewport clip-path curtain closes upward over the hero, swaps the active view at the
 * midpoint, and then opens upward to reveal the destination page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 1.05; // seconds for the clip-path curtain to close over the hero
const OPEN_DURATION = 1.05; // seconds for the curtain to open onto the next view
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const curtain = document.querySelector('[data-curtain]');
const nextBtn = document.querySelector('[data-transition-btn]');
const backBtn = document.querySelector('[data-back-btn]');

let showingB = false;
let busy = false;

function runCurtain(toB) {
  if (busy) return;
  busy = true;
  curtain.querySelector('span').textContent = toB ? 'Room 02' : 'Room 01';
  gsap.set(curtain, { clipPath: 'inset(100% 0% 0% 0%)' });

  const tl = gsap.timeline({
    onComplete() {
      showingB = toB;
      busy = false;
    },
  });

  tl.to(curtain, { clipPath: 'inset(0% 0% 0% 0%)', duration: CLOSE_DURATION, ease: EASE })
    .add(() => {
      gsap.set(viewA, { autoAlpha: toB ? 0 : 1, zIndex: toB ? 1 : 2 });
      gsap.set(viewB, { autoAlpha: toB ? 1 : 0, zIndex: toB ? 2 : 1 });
    })
    .to(curtain, { clipPath: 'inset(0% 0% 100% 0%)', duration: OPEN_DURATION, ease: EASE });
}

nextBtn.addEventListener('click', () => runCurtain(true));
backBtn.addEventListener('click', () => runCurtain(false));
