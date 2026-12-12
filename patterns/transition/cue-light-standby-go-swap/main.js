/**
 * Cue light standby-go swap.
 *
 * The page loads in standby: a red cue lamp burning over the dimmed stage. Pressing the lamp
 * runs the cue — the glow tightens for a beat, then the lens flips green and green light
 * floods the standby page: the old scene, washed green under the bright lamp, held for a
 * full beat. Then the stage hard-cuts to the new scene in a single frame, the green lamp
 * still burning down over it while the dim lifts. Nothing eases between the two views: the
 * lamp is the cut.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GO_AT = 0.5;  // seconds after the press that the lamp flips green
const CUT_AT = 1.7; // seconds after the press of the hard cut to the new scene
const CLEAR = 0.25; // seconds the green flood takes to clear after the cut
const DIM = 1.6;    // seconds the lamp takes to burn down after the cut
const WARM = 0.3;   // seconds the new scene's lantern takes to swell in
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const lens = document.querySelector('[data-lens]');
const scrim = document.querySelector('[data-scrim]');
const spill = document.querySelector('[data-spill]');
const flash = document.querySelector('[data-flash]');
const warmth = document.querySelector('[data-warmth]');
const lamp = document.querySelector('.fixture');

gsap.set(viewB, { autoAlpha: 0 });
gsap.set(flash, { autoAlpha: 0 });

const GREEN_LENS = {
  background: 'radial-gradient(circle at 38% 32%, #a8ffc6, #2fd36a 45%, #0c7c38 78%, #053f1d)',
  boxShadow: '0 0 48px 18px rgba(64, 255, 128, 0.55), inset 0 -10px 24px rgba(0, 0, 0, 0.55), inset 0 8px 14px rgba(255, 255, 255, 0.26)',
};

lamp.addEventListener('click', () => {
  gsap
    .timeline()
    .to(lens, { scale: 1.06, duration: 0.2, ease: 'power2.out' }, 0)
    .to(lens, { scale: 1, duration: 0.22, ease: 'power2.in' }, 0.24)
    // the lamp flips green and green light floods the standby page — the old scene,
    // washed green under the bright lamp — held there for the whole cue beat
    .set(lens, GREEN_LENS, GO_AT)
    .set(flash, { autoAlpha: 0.9 }, GO_AT)
    .to(spill, { autoAlpha: 0, duration: 0.3 }, GO_AT)
    // the hard cut: one frame the green standby page, the next the new scene, lamp burning
    .set(viewB, { autoAlpha: 1 }, CUT_AT)
    .set(viewA, { autoAlpha: 0 }, CUT_AT)
    .to(flash, { autoAlpha: 0, duration: CLEAR, ease: 'power2.out' }, CUT_AT)
    .to(scrim, { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, CUT_AT)
    .to(warmth, { opacity: 1, duration: WARM, ease: 'power1.inOut' }, CUT_AT)
    // fromTo with an explicit identity start: interpolating filter from 'none' would read
    // the missing values as zero and plunge the lamp to black mid-tween
    .fromTo(lens, { filter: 'brightness(1) saturate(1)' }, { filter: 'brightness(0.55) saturate(0.85)', duration: DIM, ease: 'power1.inOut' }, CUT_AT + 0.2);
});
