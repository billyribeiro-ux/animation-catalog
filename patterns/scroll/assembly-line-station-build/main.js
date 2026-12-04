/**
 * Assembly-line station build.
 *
 * A sticky stage holds a factory line: a dashed ghost of the finished van waits on the
 * belt while four stations take turns delivering parts. One scrubbed timeline maps scroll
 * progress onto the whole build (wheels, chassis, body, cab, paint wipe, trim, QC stamp);
 * the belt surface, rollers and the station checklist are set directly from progress in
 * onUpdate so they stay deterministic while scrubbing backwards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the build lags behind the scroll
const BELT_TRAVEL = 1200; // px the belt surface slides across the full scroll
const ROLLER_TURNS = 3; // full roller rotations across the full scroll
const STAGES = [
  { name: 'Rolling gear', done: 0.18 },
  { name: 'Body shell', done: 0.44 },
  { name: 'Driver cab', done: 0.58 },
  { name: 'Paint & trim', done: 0.92 },
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');
const belt = document.querySelector('[data-belt]');
const rollers = document.querySelectorAll('[data-rollers] span');
const stations = [...document.querySelectorAll('[data-station]')];
const milestones = [...document.querySelectorAll('[data-milestone]')];
const stageNum = document.querySelector('[data-stage-num]');
const stageName = document.querySelector('[data-stage-name]');
const fill = document.querySelector('[data-fill]');

// Starting states live outside the scrubbed timeline so frame 0 never flashes them on.
gsap.set('[data-part]', { autoAlpha: 0 });
gsap.set('[data-ring]', { autoAlpha: 0 });
gsap.set('[data-flash]', { autoAlpha: 0 });
gsap.set('[data-stamp]', { autoAlpha: 0, scale: 1.6 });
gsap.set('#paint-clip-rect', { attr: { width: 0 } });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.out' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateHud(self.progress);
    },
  },
});

// Station 01 — rolling gear drops onto the ghost.
timeline
  .fromTo('[data-part="wheel-a"]', { y: -56, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.05, ease: 'back.out(1.6)' }, 0.04)
  .fromTo('[data-part="wheel-b"]', { y: -56, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.05, ease: 'back.out(1.6)' }, 0.06)
  .fromTo('[data-ring="wheels"]', { attr: { r: 8 }, autoAlpha: 0.8 }, { attr: { r: 34 }, autoAlpha: 0, duration: 0.07 }, 0.09)
  .fromTo('[data-part="chassis"]', { y: -60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.05, ease: 'power3.out' }, 0.13);

// Station 02 — body shell lowered from the gantry.
timeline
  .fromTo('[data-part="body"]', { y: -70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.08, ease: 'power3.out' }, 0.28)
  .fromTo('[data-ring="body"]', { attr: { r: 8 }, autoAlpha: 0.8 }, { attr: { r: 34 }, autoAlpha: 0, duration: 0.07 }, 0.36);

// Station 03 — cab slides in from the right.
timeline
  .fromTo('[data-part="cab"]', { x: 96, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.07, ease: 'power3.out' }, 0.44)
  .fromTo('[data-ring="cab"]', { attr: { r: 8 }, autoAlpha: 0.8 }, { attr: { r: 34 }, autoAlpha: 0, duration: 0.07 }, 0.51);

// Station 04 — paint wipes on, trim pops, flash, QC stamp.
timeline
  .fromTo('#paint-clip-rect', { attr: { width: 0 } }, { attr: { width: 505 }, duration: 0.1, ease: 'power2.inOut' }, 0.58)
  .fromTo('[data-part="details"]', { scale: 0.7, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.05, transformOrigin: '50% 50%' }, 0.72)
  .fromTo('[data-flash]', { autoAlpha: 0 }, { autoAlpha: 0.55, duration: 0.03 }, 0.8)
  .to('[data-flash]', { autoAlpha: 0, duration: 0.07 }, 0.83)
  .fromTo('[data-stamp]', { autoAlpha: 0, scale: 1.6 }, { autoAlpha: 1, scale: 1, duration: 0.06, ease: 'back.out(2)' }, 0.86);

function updateHud(progress) {
  let active = STAGES.findIndex((stage) => progress < stage.done);
  if (active < 0) active = STAGES.length - 1;

  stations.forEach((station, index) => {
    station.classList.toggle('is-active', index === active && progress < STAGES[index].done);
    station.classList.toggle('is-done', progress >= STAGES[index].done);
  });
  milestones.forEach((item, index) => {
    item.classList.toggle('is-active', index === active && progress < STAGES[index].done);
    item.classList.toggle('is-done', progress >= STAGES[index].done);
  });

  stageNum.textContent = String(active + 1).padStart(2, '0');
  stageName.textContent = STAGES[active].name;

  gsap.set(belt, { backgroundPositionX: -progress * BELT_TRAVEL });
  gsap.set(rollers, { rotation: progress * 360 * ROLLER_TURNS });
  gsap.set(fill, { scaleX: progress });
}
