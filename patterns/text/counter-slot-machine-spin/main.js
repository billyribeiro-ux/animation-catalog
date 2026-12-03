/**
 * Slot-machine counter. Five digit reels launch together, cycle through full digit passes and
 * brake one after another, left to right, each landing on its digit of the winning number
 * with a small mechanical overshoot. The button re-runs the draw, and the machine replays
 * itself after a hold so a visitor always catches a spin.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NUMBER = '48271'; // the winning number, one reel per digit
const FIRST_STOP = 1.35; // seconds until the first reel stops
const STAGGER = 0.5; // seconds between reel stops
const CYCLES = 3; // full 0-9 passes before a reel lands
const BOUNCE = 1.6; // overshoot past the resting digit, in strip percent
const HOLD = 2.6; // seconds the winning number holds before the automatic replay
const FIRST_SPIN = 0.8; // seconds after load before the first automatic draw
// -----------------------------------------------------------------------------------------------

const machine = document.querySelector('[data-machine]');
const button = document.querySelector('[data-draw]');
const result = document.querySelector('[data-result]');
const reels = [];

[...NUMBER].forEach((digitChar, index) => {
  const reel = document.createElement('span');
  reel.className = 'reel';
  const strip = document.createElement('span');
  strip.className = 'strip';
  const rest = CYCLES * 10;
  const entries = Array.from({ length: rest }, (_, k) => k % 10);
  // a trailing digit past the resting one gives the overshoot something to reveal
  entries.push(Number(digitChar), (Number(digitChar) + 1) % 10);
  strip.innerHTML = entries.map((d) => `<b>${d}</b>`).join('');
  reel.appendChild(strip);
  machine.appendChild(reel);
  reels.push({ reel, strip, final: (-(rest * 100) / entries.length) });
  if (index < NUMBER.length - 1) {
    const sep = document.createElement('span');
    sep.className = 'sep';
    sep.textContent = '◆';
    machine.appendChild(sep);
  }
});

let timeline = null;
let replay = null;

function spin() {
  if (replay) replay.kill();
  if (timeline) timeline.kill();
  gsap.set(result, { autoAlpha: 0 });
  result.textContent = `Tonight's number is ${[...NUMBER].join(' ')} — one entry in 100,000 takes the jackpot.`;
  timeline = gsap.timeline({
    onComplete: () => {
      replay = gsap.delayedCall(HOLD, spin);
    },
  });
  reels.forEach(({ reel, strip, final }, index) => {
    const stop = FIRST_STOP + index * STAGGER;
    gsap.set(strip, { yPercent: 0 });
    gsap.set(reel, { opacity: 1 });
    timeline
      .to(strip, { yPercent: final, duration: stop, ease: 'power3.inOut' }, 0)
      .to(strip, { yPercent: final - BOUNCE, duration: 0.13, ease: 'power2.out' }, stop)
      .to(strip, { yPercent: final, duration: 0.3, ease: 'power2.inOut' }, stop + 0.13)
      .fromTo(
        reel,
        { boxShadow: 'inset 0 0 0 2px rgba(232, 196, 121, 0.9)' },
        { boxShadow: 'inset 0 0 0 2px rgba(232, 196, 121, 0)', duration: 0.8, ease: 'power2.out' },
        stop
      );
  });
  timeline.fromTo(
    result,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out' },
    FIRST_STOP + (NUMBER.length - 1) * STAGGER + 0.3
  );
}

button.addEventListener('click', spin);
replay = gsap.delayedCall(FIRST_SPIN, spin);
