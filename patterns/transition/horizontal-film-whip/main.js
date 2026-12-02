/**
 * Horizontal film whip.
 *
 * Pulls back briefly in anticipation, whips a 35mm horizontal film strip across an optical
 * streak bridge with peak horizontal shear and directional blur streaks, then snaps the incoming
 * cinema frame crisply into focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RECOIL_DURATION = 0.2; // seconds for camera pull-back before the whip starts
const WHIP_DURATION = 1.72; // seconds to slide horizontally across the optical splice bridge
const SNAP_DURATION = 0.26; // seconds for the incoming frame to lock cleanly into place
const PEAK_SKEW_DEG = 8.5; // horizontal motion shear angle at peak whip velocity
const PEAK_STREAK_OPACITY = 0.92; // opacity of the directional motion-blur speed streaks at mid-whip
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const streaks = document.querySelector('[data-streaks]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const badge = document.querySelector('[data-badge]');

const COPY = [
  { badge: '35mm · Scene 01 / 02', button: 'Whip Pan to Reel 02' },
  { badge: '35mm · Scene 02 / 02', button: 'Whip Pan to Reel 01' },
];

let sceneIndex = 0;
let busy = false;

function runWhip() {
  if (busy) return;
  busy = true;

  const nextIndex = sceneIndex === 0 ? 1 : 0;
  const goingRight = nextIndex === 1;
  const fromVw = sceneIndex === 0 ? 0 : -142;
  const toVw = nextIndex === 0 ? 0 : -142;
  const recoilVw = goingRight ? fromVw + 3 : fromVw - 3;
  const skew = goingRight ? -PEAK_SKEW_DEG : PEAK_SKEW_DEG;

  const whipStart = RECOIL_DURATION;
  const whipMid = whipStart + WHIP_DURATION * 0.5;
  const snapStart = whipStart + WHIP_DURATION;

  const tl = gsap.timeline({
    onComplete() {
      sceneIndex = nextIndex;
      badge.textContent = COPY[sceneIndex].badge;
      label.textContent = COPY[sceneIndex].button;
      busy = false;
    },
  });

  // 1. Brief anticipation pull-back
  tl.to(
    track,
    {
      x: `${recoilVw}vw`,
      scale: 0.93,
      duration: RECOIL_DURATION,
      ease: 'power2.in',
    },
    0,
  );

  // 2. High-velocity horizontal whip-pan across the optical splice bridge
  tl.to(
    track,
    {
      x: `${toVw}vw`,
      duration: WHIP_DURATION,
      ease: 'power2.inOut',
    },
    whipStart,
  );

  // Directional shear and speed streaks peak through the center of the whip
  tl.to(
    track,
    {
      skewX: skew,
      scaleX: 1.12,
      duration: WHIP_DURATION * 0.48,
      ease: 'power2.in',
    },
    whipStart,
  );
  tl.to(
    track,
    {
      skewX: 0,
      scaleX: 1,
      duration: WHIP_DURATION * 0.52,
      ease: 'power3.out',
    },
    whipMid,
  );

  tl.to(
    streaks,
    { opacity: PEAK_STREAK_OPACITY, duration: WHIP_DURATION * 0.44, ease: 'power2.in' },
    whipStart,
  );
  tl.to(streaks, { opacity: 0, duration: WHIP_DURATION * 0.5, ease: 'power3.out' }, whipMid);

  // 3. Crisp lens lock onto the incoming scene
  tl.to(
    track,
    {
      scale: 1,
      duration: SNAP_DURATION,
      ease: 'back.out(1.6)',
    },
    snapStart - 0.08,
  );
}

trigger.addEventListener('click', runWhip);
