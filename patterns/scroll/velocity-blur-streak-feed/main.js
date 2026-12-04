/**
 * Velocity blur streak. A page-wide ScrollTrigger reads the scroll velocity into a clamped
 * vertical blur radius; the ticker decays it quickly, so a fast flick streaks every feed
 * row along the direction of travel — one shared feGaussianBlur with a y-only radius — and
 * the feed snaps back to sharp shortly after the page rests.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_BLUR = 16;        // px of vertical blur at the fastest flicks
const GAIN = 260;           // px/s of scroll velocity per pixel of blur
const TIME_CONSTANT = 0.9;  // seconds to fall back to sharp — quick, with a soft tail
const RISE = 20;            // how quickly the blur takes on the raw velocity
const STEP = 0.05;          // smallest blur change worth repainting for
// ---------------------------------------------------------------------------------------------

const node = document.getElementById('vblur-node');
const read = document.querySelector('[data-read]');
const streak = { target: 0, value: 0, applied: -1 };

ScrollTrigger.create({
  onUpdate(self) {
    streak.target = Math.min(MAX_BLUR, Math.abs(self.getVelocity()) / GAIN);
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  streak.value += (streak.target - streak.value) * (1 - Math.exp(-dt * RISE));
  streak.target *= Math.exp(-dt / TIME_CONSTANT);
  if (Math.abs(streak.value - streak.applied) < STEP) return;
  streak.applied = streak.value;
  node.setAttribute('stdDeviation', `0 ${streak.value.toFixed(2)}`);
  read.textContent = streak.value.toFixed(1);
});
