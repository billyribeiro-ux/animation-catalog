/**
 * Velocity tilt. A page-wide ScrollTrigger reads the scroll velocity; a clamped, decaying
 * pitch is written to the sheet of rows with rotateX under one shared perspective, so the
 * sheet of entries tips away on a downward flick, leans in on an upward one, and lies
 * level wherever the scroll comes to rest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 20;        // degrees of pitch at the fastest flicks
const GAIN = 150;           // px/s of scroll velocity per degree; lower is touchier
const TIME_CONSTANT = 2.5;  // seconds for the pitch to fall back to level
const RISE = 100;            // how quickly the pitch takes on the raw velocity
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const read = document.querySelector('[data-read]');
const tilt = { target: 0, value: 0 };

ScrollTrigger.create({
  onUpdate(self) {
    const v = self.getVelocity();
    tilt.target = gsap.utils.clamp(-MAX_TILT, MAX_TILT, -v / GAIN);
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  tilt.value += (tilt.target - tilt.value) * (1 - Math.exp(-dt * RISE));
  tilt.target *= Math.exp(-dt / TIME_CONSTANT);
  gsap.set(sheet, { rotationX: tilt.value });
  read.textContent = `${tilt.value >= 0 ? '+' : '-'}${Math.abs(tilt.value).toFixed(1)}°`;
});
