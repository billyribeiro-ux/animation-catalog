/**
 * Film gate horizontal whip.
 *
 * Pulls back slightly into the film gate, whips Scene A right-out while Scene B rushes in from
 * the left behind horizontal motion streaks and blur, then locks Scene B cleanly into center.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // total seconds for anticipation, horizontal whip and mechanical lock-in
const SKEW_X = -10; // horizontal motion-skew angle in degrees during peak whip speed
const STRETCH_X = 1.12; // horizontal anamorphic smear stretch at peak speed
const GATE_SCALE = 0.94; // subtle pull-back scale while the film gate moves
const OVERSHOOT_PCT = 2.6; // percent overshoot before locking cleanly into center
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const views = [...document.querySelectorAll('[data-view]')];
const divider = document.querySelector('[data-divider]');
const streaks = document.querySelector('[data-streaks]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Whip to Scene B', 'Whip to Scene A'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(track, { xPercent: 0, scale: 1, scaleX: 1, skewX: 0 });
  gsap.set(views[index], { xPercent: 0, zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { xPercent: -100, zIndex: 1, autoAlpha: 0 });
  gsap.set(divider, { opacity: 0 });
  gsap.set(streaks, { opacity: 0 });
  triggerLabel.textContent = LABELS[index];
}

function runWhip() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];

  gsap.set(track, { xPercent: 0, scale: 1, scaleX: 1, skewX: 0 });
  gsap.set(outgoing, { xPercent: 0, zIndex: 2, autoAlpha: 1 });
  gsap.set(incoming, { xPercent: -100, zIndex: 3, autoAlpha: 1 });
  gsap.set(divider, { opacity: 1 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  // 1. Brief gate recoil and anticipation before the whip.
  timeline.to(
    track,
    { xPercent: -4, scale: GATE_SCALE, duration: DURATION * 0.16, ease: 'power2.out' },
    0
  );

  // 2. High-velocity rightward whip pushing outgoing scene right-out and incoming into center.
  timeline.to(
    track,
    { xPercent: 100 + OVERSHOOT_PCT, duration: DURATION * 0.62, ease: 'sine.inOut' },
    DURATION * 0.16
  );

  // Directional smear stretch, motion skew and light streaks peaking across mid-whip.
  timeline.to(
    track,
    { scaleX: STRETCH_X, skewX: SKEW_X, duration: DURATION * 0.31, ease: 'power2.in' },
    DURATION * 0.16
  );
  timeline.to(
    track,
    { scaleX: 1, skewX: 0, duration: DURATION * 0.31, ease: 'power2.out' },
    DURATION * 0.47
  );
  timeline.to(
    streaks,
    { opacity: 1, duration: DURATION * 0.28, ease: 'power2.in' },
    DURATION * 0.18
  );
  timeline.to(
    streaks,
    { opacity: 0, duration: DURATION * 0.28, ease: 'power2.out' },
    DURATION * 0.5
  );

  // 3. Mechanical gate detent lock-in to exact center.
  timeline.to(
    track,
    { xPercent: 100, scale: 1, duration: DURATION * 0.22, ease: 'power3.out' },
    DURATION * 0.78
  );
  timeline.to(
    divider,
    { opacity: 0, duration: DURATION * 0.16, ease: 'power1.out' },
    DURATION * 0.78
  );

  triggerLabel.textContent = LABELS[nextIndex];
}

setResting(activeIndex);
trigger.addEventListener('click', runWhip);
