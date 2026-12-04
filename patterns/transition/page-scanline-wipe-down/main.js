/**
 * Laser scanline wipe. A glowing horizontal scanline sweeps down the screen; above the
 * line the incoming view is already written in, below it the old view still shows. The
 * reveal is a clip-path inset on the incoming view, and the line is a glow bar kept
 * exactly on the clip edge by one shared progress value. The restore sweeps back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.6; // seconds for the scanline to cross the screen
const TRAIL = 120; // px of afterglow that rides above the line
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const laser = document.querySelector('[data-laser]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

let height = window.innerHeight;
window.addEventListener('resize', () => {
  height = window.innerHeight;
});

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  const proxy = { p: 0 };
  gsap.set(laser, { opacity: 1 });
  gsap
    .timeline({
      onComplete: () => {
        busy = false;
        gsap.set(laser, { opacity: 0 });
      },
    })
    .to(proxy, {
      p: 1,
      duration: SWEEP,
      ease: 'power1.inOut',
      onUpdate: () => {
        const p = proxy.p;
        // Downward sweep: the line travels down and the new view is revealed above it.
        // Upward sweep (restore): the line travels up and the new view is revealed below.
        laser.style.transform = `translate3d(0, ${(dir > 0 ? p : 1 - p) * height}px, 0)`;
        viewB.style.clipPath =
          dir > 0
            ? `inset(0% 0% ${((1 - p) * 100).toFixed(2)}% 0%)`
            : `inset(${((1 - p) * 100).toFixed(2)}% 0% 0% 0%)`;
      },
    }, 0);
}

// Keep the glow trail above the line on a downward wipe, below it on a restore.
const trail = laser.querySelector('.trail');
nextBtn.addEventListener('click', () => {
  trail.style.bottom = '100%';
  trail.style.top = 'auto';
  trail.style.background = 'linear-gradient(to top, rgba(120, 220, 255, 0.3), rgba(120, 220, 255, 0))';
  go(1);
});
backBtn.addEventListener('click', () => {
  trail.style.bottom = 'auto';
  trail.style.top = '100%';
  trail.style.background = 'linear-gradient(to bottom, rgba(120, 220, 255, 0.3), rgba(120, 220, 255, 0))';
  go(-1);
});
