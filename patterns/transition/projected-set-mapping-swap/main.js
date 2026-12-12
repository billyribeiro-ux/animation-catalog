/**
 * Projected set mapping. A white theatre set stands on the deck. One click fades up the
 * projector beams and sweeps mapped artwork across each flat and block with a crawling edge
 * trace, until the set pieces themselves compose the incoming page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_POSE = { rotationX: 6, rotationY: -16, scale: 0.78 }; // rig at rest
const END_POSE = { rotationX: 3, rotationY: -6, scale: 0.84 }; // rig as the set is mapped
const SWEEP = 0.55; // seconds for artwork to cross one small panel
const BACK_SWEEP = 0.62; // the big back flat takes a little longer
const SWEEP_AT = [0.45, 0.65, 0.75]; // block, side flat, back flat start times (s)
const CHIP_AT = 1.55; // seconds in: the Act II chip fades up
// ---------------------------------------------------------------------------------------------

const rig = document.querySelector('[data-rig]');
const intro = document.querySelector('[data-intro]');
const chip = document.querySelector('[data-chip]');
const beams = gsap.utils.toArray('.beam');
const projs = {
  blk: document.querySelector('[data-proj="blk"]'),
  side: document.querySelector('[data-proj="side"]'),
  back: document.querySelector('[data-proj="back"]'),
};
const traces = {
  blk: document.querySelector('[data-trace="blk"]'),
  side: document.querySelector('[data-trace="side"]'),
  back: document.querySelector('[data-trace="back"]'),
};

gsap.set(rig, { xPercent: -50, yPercent: -50, transformStyle: 'preserve-3d', ...START_POSE });
gsap.set(Object.values(projs), { clipPath: 'inset(0px 100% 0px 0px)' });
gsap.set(Object.values(traces), { xPercent: -100, autoAlpha: 0 });
gsap.set(beams, { autoAlpha: 0 });
gsap.set(chip, { autoAlpha: 0 });

const tl = gsap.timeline({ paused: true });
tl.to(intro, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0)
  .to(beams, { autoAlpha: 0.9, duration: 0.45, ease: 'power1.out' }, 0.12)
  .to(rig, { ...END_POSE, duration: 1.7, ease: 'power1.inOut' }, 0.15);

[['blk', 0], ['side', 1], ['back', 2]].forEach(([key, i]) => {
  const dur = key === 'back' ? BACK_SWEEP : SWEEP;
  const at = SWEEP_AT[i];
  // The back flat sweeps right-to-left so its crawl starts in the open, clear of the wing flat.
  const fromClip = key === 'back' ? 'inset(0px 0% 0px 100%)' : 'inset(0px 100% 0px 0px)';
  const toClip = 'inset(0px 0% 0px 0%)';
  tl.fromTo(
    projs[key],
    { clipPath: fromClip },
    { clipPath: toClip, duration: dur, ease: 'power2.inOut' },
    at
  );
  tl.fromTo(
    traces[key],
    { xPercent: key === 'back' ? 100 : -100, autoAlpha: 0.95 },
    { xPercent: key === 'back' ? -100 : 100, autoAlpha: 0.95, duration: dur, ease: 'power2.inOut' },
    at
  );
  tl.to(traces[key], { autoAlpha: 0, duration: 0.16 }, at + dur);
});
tl.to(chip, { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, CHIP_AT);

const resetAll = () => {
  tl.pause(0);
  gsap.set(rig, { ...START_POSE });
  gsap.set(Object.values(projs), { autoAlpha: 1, clipPath: 'inset(0px 100% 0px 0px)' });
  gsap.set(Object.values(traces), { xPercent: -100, autoAlpha: 0 });
  gsap.set(beams, { autoAlpha: 0 });
  gsap.set(chip, { autoAlpha: 0 });
  gsap.set(intro, { autoAlpha: 1, y: 0 });
};

document.querySelector('[data-go]').addEventListener('click', () => {
  resetAll();
  tl.play(0);
});

document.querySelector('[data-reset]').addEventListener('click', () => {
  tl.pause(0);
  gsap.killTweensOf(gsap.utils.toArray('[data-rig], [data-intro], [data-chip], .beam, [data-proj], [data-trace]'));
  gsap.to(intro, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  gsap.to(rig, { ...START_POSE, duration: 0.6, ease: 'power3.inOut' });
  gsap.to(beams.concat(chip), { autoAlpha: 0, duration: 0.25 });
  gsap.to(Object.values(projs), {
    autoAlpha: 0,
    duration: 0.3,
    ease: 'power1.in',
    onComplete: resetAll,
  });
});
