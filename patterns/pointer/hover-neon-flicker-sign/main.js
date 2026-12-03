/**
 * Neon flicker sign. The wordmark idles on a slow breathing glow. Hovering it ramps the
 * tubes brighter and starts a looping fault: irregular dips, double blinks and one
 * longer brown-out per cycle, each word failing on its own schedule, plus a tiny
 * high-frequency buzz in the sign's position. Leaving the sign kills the fault and the
 * glow settles back to its calm breath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_PINK = 0.58; // resting brightness of the pink word
const IDLE_CYAN = 0.55; // resting brightness of the cyan word
const HOT = 1.05; // brightness while hovered, before faults dip it
const BREATH_SECONDS = 1.8; // seconds of the idle breathing cycle
const CYCLE = 2.66; // seconds of one flicker loop, before the repeat delay
const BUZZ_PX = 0.7; // max px of the buzz jitter
// ---------------------------------------------------------------------------------------------

const sign = document.querySelector('[data-sign]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pink = { v: IDLE_PINK };
const cyan = { v: IDLE_CYAN };

function apply() {
  sign.style.setProperty('--glow-p', pink.v.toFixed(3));
  sign.style.setProperty('--glow-c', cyan.v.toFixed(3));
}

let breath = null;
let fault = null;
let buzz = null;

function stopAll() {
  gsap.killTweensOf([pink, cyan]);
  if (fault) fault.kill();
  if (buzz) buzz.kill();
  fault = null;
  buzz = null;
}

function startBreath() {
  stopAll();
  breath = [
    gsap.to(pink, { v: 0.72, duration: BREATH_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut', onUpdate: apply }),
    gsap.to(cyan, { v: 0.68, duration: BREATH_SECONDS + 0.5, yoyo: true, repeat: -1, ease: 'sine.inOut', onUpdate: apply }),
  ];
}

function startFault() {
  stopAll();
  pink.v = HOT;
  cyan.v = HOT;
  apply();
  // A repeating timeline of tube faults. Faults are spaced closer together than the eye
  // can rest — no flat stretch longer than ~0.3 s — so the sign is always mid-flicker.
  fault = gsap.timeline({ repeat: -1, repeatDelay: 0.2, onUpdate: apply });
  fault
    // quick stutter on the cyan word
    .to(cyan, { v: 0.4, duration: 0.05 }, 0.4)
    .to(cyan, { v: HOT, duration: 0.06 }, 0.48)
    // double blink on the pink word
    .to(pink, { v: 0.38, duration: 0.05 }, 0.82)
    .to(pink, { v: HOT, duration: 0.05 }, 0.9)
    .to(pink, { v: 0.5, duration: 0.04 }, 0.99)
    .to(pink, { v: HOT, duration: 0.08 }, 1.07)
    // cyan hiccups again
    .to(cyan, { v: 0.5, duration: 0.05 }, 1.42)
    .to(cyan, { v: HOT, duration: 0.07 }, 1.51)
    // the brown-out: both words sag, stutter, then snap back
    .to(pink, { v: 0.14, duration: 0.12, ease: 'power2.in' }, 1.78)
    .to(cyan, { v: 0.18, duration: 0.11, ease: 'power2.in' }, 1.8)
    .to(pink, { v: 0.8, duration: 0.05 }, 1.92)
    .to(cyan, { v: 0.75, duration: 0.05 }, 1.93)
    .to(pink, { v: 0.42, duration: 0.05 }, 2.01)
    .to(cyan, { v: 0.46, duration: 0.05 }, 2.02)
    .to(pink, { v: HOT, duration: 0.12, ease: 'power2.out' }, 2.12)
    .to(cyan, { v: HOT, duration: 0.12, ease: 'power2.out' }, 2.13)
    // a small wobble carries the loop out so it never sits still
    .to(pink, { v: HOT - 0.12, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 2.3);
  // High-frequency buzz: small random offsets every few frames while hovered.
  buzz = gsap.to(sign, {
    x: `random(-${BUZZ_PX}, ${BUZZ_PX})`,
    y: `random(-${BUZZ_PX / 2}, ${BUZZ_PX / 2})`,
    duration: 0.055,
    repeat: -1,
    repeatRefresh: true,
    ease: 'none',
  });
}

sign.addEventListener('pointerenter', () => {
  if (reduced) return;
  startFault();
});

sign.addEventListener('pointerleave', () => {
  if (reduced) return;
  startBreath();
});

apply();
if (!reduced) startBreath();
