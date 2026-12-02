/**
 * Audio player disc spin: the vinyl rotates continuously at a steady 33⅓ rpm, an EQ meter
 * dances under the track, the progress bar and timecode advance, and the whole readout is
 * driven from one clock so the page is a pure function of time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RPM_SECONDS = 1.82; // seconds per disc revolution (33 1/3 rpm)
const TRACK_SECONDS = 372; // full length of side A in seconds
const TRACK_START = 161; // seconds already elapsed when the page opens
const EQ_STEPS = [0.28, 0.62, 0.95, 0.45, 0.74, 0.36]; // peak scale per EQ bar
const EQ_BASE = 0.42; // seconds for one EQ bounce
// ---------------------------------------------------------------------------------------------

const rotor = document.querySelector('[data-rotor]');
const progress = document.querySelector('[data-progress]');
const nowLabel = document.querySelector('[data-now]');
const bars = gsap.utils.toArray('[data-eq] span');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const two = (value) => String(Math.floor(value)).padStart(2, '0');

if (reduced) {
  const elapsed = TRACK_START;
  gsap.set(progress, { scaleX: elapsed / TRACK_SECONDS });
  nowLabel.textContent = `${two(elapsed / 60)}:${two(elapsed % 60)}`;
  gsap.set(bars, { scaleY: 0.4 });
} else {
  // Steady platter rotation.
  gsap.to(rotor, { rotation: 360, duration: RPM_SECONDS, repeat: -1, ease: 'none' });

  // VU-style dancing EQ bars, each on its own rhythm.
  bars.forEach((bar, index) => {
    gsap.to(bar, {
      scaleY: EQ_STEPS[index],
      duration: EQ_BASE + index * 0.06,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: index * 0.09,
    });
  });

  // Progress bar and timecode advance from one clock.
  gsap.ticker.add((time) => {
    const elapsed = (TRACK_START + time) % TRACK_SECONDS;
    gsap.set(progress, { scaleX: elapsed / TRACK_SECONDS });
    nowLabel.textContent = `${two(elapsed / 60)}:${two(elapsed % 60)}`;
  });
}
