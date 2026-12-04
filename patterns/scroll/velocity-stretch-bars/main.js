/**
 * Velocity stretch bars. A page-wide ScrollTrigger turns the scroll velocity into a strain
 * value from 0 to 1; a ticker decays that value exponentially, and every bar stretches by
 * its own share of the strain on top of a deterministic resting rhythm.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BARS = 56;            // bars in the gauge
const GAIN = 2600;          // px/s of scroll velocity that reads as full strain
const TIME_CONSTANT = 0.5;  // seconds for the strain to fall back to the resting rhythm
const RISE = 18;            // how quickly the strain takes on the raw velocity
// ---------------------------------------------------------------------------------------------

const band = document.querySelector('[data-band]');
const read = document.querySelector('[data-read]');
const bars = [];

for (let i = 0; i < BARS; i++) {
  const bar = document.createElement('i');
  // A calm skyline each bar returns to, and its own reach when the page moves.
  const idle = Math.min(0.55, 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(i * 0.53 + 1.1)) * (0.55 + 0.45 * Math.sin(i * 0.19)));
  const spread = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(i * 0.87 + 0.6));
  if (i % 9 === 4) bar.className = 'is-accent';
  band.appendChild(bar);
  bars.push({ el: bar, idle, spread });
}

const strain = { target: 0, value: 0 };

ScrollTrigger.create({
  onUpdate(self) {
    strain.target = Math.min(1, Math.abs(self.getVelocity()) / GAIN);
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  strain.value += (strain.target - strain.value) * (1 - Math.exp(-dt * RISE));
  strain.target *= Math.exp(-dt / TIME_CONSTANT);
  for (const b of bars) {
    const s = Math.min(1, b.idle + strain.value * b.spread);
    b.el.style.transform = `scaleY(${s.toFixed(3)})`;
  }
  read.textContent = strain.value.toFixed(2);
});
