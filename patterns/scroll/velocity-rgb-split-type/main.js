/**
 * Velocity RGB split. A page-wide ScrollTrigger reads the scroll velocity; a proportional
 * separation is clamped and decayed on an exponential clock, then written as red and cyan
 * text-shadows on opposite sides of every display heading. At rest the split is zero and
 * the type is one clean ink.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_OFFSET = 16;      // px the red and cyan ghosts separate at full speed
const GAIN = 240;           // px/s of scroll velocity per pixel of separation
const TIME_CONSTANT = 0.5;  // seconds for the split to fall back to zero
const RISE = 16;            // how quickly the split takes on the raw velocity
// ---------------------------------------------------------------------------------------------

const heads = gsap.utils.toArray('[data-split]');
const read = document.querySelector('[data-read]');
const offset = document.querySelector('[data-offset]');
const split = { target: 0, value: 0 };

ScrollTrigger.create({
  onUpdate(self) {
    const v = self.getVelocity();
    split.target = Math.min(MAX_OFFSET, Math.abs(v) / GAIN);
    read.textContent = String(Math.min(9999, Math.round(Math.abs(v)))).padStart(4, '0');
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  split.value += (split.target - split.value) * (1 - Math.exp(-dt * RISE));
  split.target *= Math.exp(-dt / TIME_CONSTANT);
  const o = split.value.toFixed(2);
  heads.forEach((head) => {
    head.style.textShadow = `${-o}px 0 rgba(255, 42, 86, 0.85), ${o}px 0 rgba(0, 229, 255, 0.85)`;
  });
  offset.textContent = split.value.toFixed(1);
});
