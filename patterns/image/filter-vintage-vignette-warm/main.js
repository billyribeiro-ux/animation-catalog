/**
 * Vintage vignette warm grade. The photograph starts as a flat, cool, ungraded scan; a
 * click on the bench button develops it into a warm analog film stock grade. A GSAP
 * timeline tweens the image's CSS filter between two matching filter lists and fades in
 * three stacked, isolated blend layers — a soft-light warm tint, a lighten layer that
 * lifts the shadows, a radial vignette — plus heavier grain. A second click rescans.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEVELOP_TIME = 2.5; // seconds the print takes to come up
const EASE = 'power2.out';
const FLAT = { saturate: 0.5, contrast: 0.82, brightness: 0.94, sepia: 0, hue: 0 };
const FILM = { saturate: 1.14, contrast: 1.04, brightness: 1.06, sepia: 0.32, hue: -8 };
const GRAIN = 0.16; // grain opacity once developed
// ---------------------------------------------------------------------------------------------

const scanEl = document.querySelector('[data-scan]');
const densityEl = document.querySelector('[data-density]');
const modeEl = document.querySelector('[data-mode]');
const labelEl = document.querySelector('[data-label]');
const button = document.querySelector('.develop');

const filterOf = (v) =>
  `saturate(${v.saturate}) contrast(${v.contrast}) brightness(${v.brightness}) sepia(${v.sepia}) hue-rotate(${v.hue}deg)`;

const timeline = gsap
  .timeline({ paused: true, defaults: { duration: DEVELOP_TIME, ease: EASE } })
  .fromTo(scanEl, { filter: filterOf(FLAT) }, { filter: filterOf(FILM) }, 0)
  .to('.tint', { opacity: 1 }, 0)
  .to('.lift', { opacity: 1 }, 0)
  .to('.vig', { opacity: 1 }, 0)
  .to('.grainlay', { opacity: GRAIN }, 0);

timeline.eventCallback('onUpdate', () => {
  densityEl.textContent = `${String(Math.round(timeline.progress() * 100)).padStart(3, '0')}%`;
});

let developed = false;
button.addEventListener('click', () => {
  developed = !developed;
  if (developed) {
    timeline.play();
    modeEl.textContent = 'print';
    labelEl.textContent = 'Rescan negative';
  } else {
    timeline.reverse();
    modeEl.textContent = 'scan';
    labelEl.textContent = 'Develop print';
  }
});
