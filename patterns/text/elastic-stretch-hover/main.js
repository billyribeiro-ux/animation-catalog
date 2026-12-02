/**
 * Elastic stretch hover. On pointer enter the specimen lines pull wide on scaleX with a small
 * scaleY squash for volume, hold the pull for a beat while breathing a little wider, then
 * settle back with a long elastic ease; a faint sway loop takes over once the rebound has
 * died down so the hover state never freezes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH_X = 1.36; // how far the lines pull wide at the peak of the stretch (scaleX)
const COMPRESS_Y = 0.9; // the squash that accompanies the pull, as if preserving volume
const SNAP = 0.34; // seconds of the initial pull
const HOLD = 0.6; // seconds the lines stay pulled wide, breathing, before they settle
const HOLD_SWAY = 0.05; // extra scaleX the lines breathe over while held open
const REBOUND = 1.9; // seconds of elastic settle back to rest
const IDLE_SWAY = 0.016; // scaleX amplitude of the faint sway loop while held open
// ---------------------------------------------------------------------------------------------

const specimen = document.querySelector('.specimen');
const lines = gsap.utils.toArray('.line');
let idle = [];

function stopIdle() {
  idle.forEach((tween) => tween.kill());
  idle = [];
}

function startIdle() {
  idle = lines.map((line, index) =>
    gsap.to(line, {
      scaleX: 1 + IDLE_SWAY,
      duration: 1.15,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: index * 0.32,
    }),
  );
}

specimen.addEventListener('pointerenter', () => {
  stopIdle();
  gsap
    .timeline({ onComplete: startIdle })
    .to(lines, { scaleX: STRETCH_X, scaleY: COMPRESS_Y, duration: SNAP, ease: 'power3.out', stagger: 0.08 })
    .to(lines, { scaleX: STRETCH_X + HOLD_SWAY, duration: HOLD / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 })
    .to(lines, { scaleX: 1, scaleY: 1, duration: REBOUND, ease: 'elastic.out(1.15, 0.24)', stagger: 0.08 }, '>-0.02');
});

specimen.addEventListener('pointerleave', () => {
  stopIdle();
  gsap.to(lines, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'power3.out', overwrite: true });
});
