/**
 * Play/pause icon morph.
 *
 * The visible triangle is one SVG path; MorphSVGPlugin tweens its points into the twin
 * bars of a pause glyph (the hidden pause path only supplies the target shape), and back
 * again on the next click. Around it, the player comes alive: the equalizer dances, the
 * progress bar and clock advance, and the record turns while the track plays.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_TIME = 1.15;  // seconds the icon takes to change shape
const TRACK_LENGTH = 242; // seconds; the static readout shows 4:02
const SPIN = 7;           // degrees per second the record turns while playing
const START_AT = 87;      // seconds into the track when the page opens (1:27)
// ---------------------------------------------------------------------------------------------

const icon = document.querySelector('.icon');
const pauseShape = document.querySelector('.pause-shape');
const playBtn = document.querySelector('[data-play]');
const bars = gsap.utils.toArray('[data-eq] i');
const fill = document.querySelector('[data-fill]');
const nowEl = document.querySelector('[data-now]');
const art = document.querySelector('[data-art]');

const TRIANGLE = icon.getAttribute('d');
let playing = false;
let time = START_AT;
let spin = 0;
let last = 0;
const levels = bars.map(() => 0.15);

function fmt(sec) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

playBtn.addEventListener('click', () => {
  playing = !playing;
  gsap.to(icon, {
    morphSVG: playing ? pauseShape : TRIANGLE,
    duration: MORPH_TIME,
    ease: 'power2.inOut',
    overwrite: true,
  });
  gsap.to(playBtn, {
    boxShadow: playing ? '0 0 0 12px rgba(255, 182, 72, 0.12)' : '0 0 0 0px rgba(255, 182, 72, 0)',
    duration: 0.6,
    ease: 'power2.out',
    overwrite: true,
  });
});

gsap.ticker.add((t) => {
  const dt = Math.min(0.05, t - last);
  last = t;
  if (playing) {
    time = time + dt >= TRACK_LENGTH ? 0 : time + dt;
    spin += SPIN * dt;
    art.style.transform = `rotate(${spin.toFixed(2)}deg)`;
  }
  bars.forEach((bar, index) => {
    const target = playing ? 0.25 + 0.75 * Math.abs(Math.sin(t * 3.1 + index * 1.7)) : 0.15;
    levels[index] += (target - levels[index]) * Math.min(1, dt * 10);
    bar.style.transform = `scaleY(${levels[index].toFixed(3)})`;
  });
  fill.style.transform = `scaleX(${(time / TRACK_LENGTH).toFixed(4)})`;
  nowEl.textContent = fmt(time);
});
