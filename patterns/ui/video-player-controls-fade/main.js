/**
 * Video player controls fade: controls, title bar, and edge scrims reveal on pointer motion
 * and fade smoothly away once the mouse goes idle, leaving only the unobstructed film frame
 * and a thin ambient progress hairline. When no pointer has moved yet, an ambient cycle
 * demonstrates the active -> fading -> idle lifecycle and yields immediately on pointermove.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 1400; // milliseconds of pointer stillness before controls fade
const FADE_SECONDS = 1.25; // seconds the idle fade-out takes
const FILM_LENGTH = 96; // seconds of runtime the progress bar represents
const DRIFT_SECONDS = 16; // seconds for one pass of the slow poster drift
const DEMO_HOLD = 1.1; // seconds the ambient cycle holds controls visible before fading
// ---------------------------------------------------------------------------------------------

const player = document.querySelector('[data-player]');
const controls = document.querySelector('[data-controls]');
const chrome = gsap.utils.toArray('[data-chrome]');
const idleStatus = document.querySelector('[data-idle-status]');
const seekFill = document.querySelector('[data-seek-fill]');
const ambientFill = document.querySelector('[data-ambient-fill]');
const seekKnob = document.querySelector('[data-seek-knob]');
const elapsedLabel = document.querySelector('[data-elapsed]');
const poster = document.querySelector('.poster');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const two = (value) => String(Math.floor(value)).padStart(2, '0');

if (!reduced) {
  gsap.fromTo(
    poster,
    { scale: 1.03 },
    { scale: 1.11, xPercent: -1.6, duration: DRIFT_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut' },
  );
}

gsap.ticker.add((time) => {
  const seconds = ((time + 18) % FILM_LENGTH + FILM_LENGTH) % FILM_LENGTH;
  const progress = seconds / FILM_LENGTH;
  gsap.set([seekFill, ambientFill], { scaleX: progress });
  gsap.set(seekKnob, { left: `${progress * 100}%` });
  elapsedLabel.textContent = `${two(seconds / 60)}:${two(seconds % 60)}`;
});

let idleTimer = null;
let controlsVisible = true;
let ambientCycle = null;

function stopAmbient() {
  if (ambientCycle) {
    ambientCycle.kill();
    ambientCycle = null;
  }
}

function showControls(duration = 0.35) {
  controlsVisible = true;
  player.classList.remove('is-idle');
  idleStatus.textContent = 'MOUSE ACTIVE';
  gsap.killTweensOf([controls, ...chrome, idleStatus]);
  gsap.to(controls, { autoAlpha: 1, y: 0, duration, ease: 'power2.out' });
  gsap.to(chrome, { autoAlpha: 1, duration, ease: 'power2.out' });
  gsap.to(idleStatus, { autoAlpha: 0.72, duration, ease: 'power2.out' });
}

function fadeControls(duration = FADE_SECONDS) {
  controlsVisible = false;
  player.classList.add('is-idle');
  idleStatus.textContent = 'IDLE · FADING';
  gsap.killTweensOf([controls, ...chrome, idleStatus]);
  gsap.to(controls, { autoAlpha: 0, y: 14, duration, ease: 'power2.inOut' });
  gsap.to(chrome, { autoAlpha: 0, duration, ease: 'power2.inOut' });
  gsap.to(idleStatus, { autoAlpha: 0, duration: duration * 0.85, ease: 'power2.inOut' });
}

function wake() {
  stopAmbient();
  window.clearTimeout(idleTimer);
  if (!controlsVisible) {
    showControls(0.35);
  } else {
    idleStatus.textContent = 'MOUSE ACTIVE';
  }
  idleTimer = window.setTimeout(() => fadeControls(FADE_SECONDS), IDLE_MS);
}

player.addEventListener('pointermove', wake);
player.addEventListener('pointerleave', () => {
  stopAmbient();
  window.clearTimeout(idleTimer);
  fadeControls(0.7);
});

if (!reduced) {
  // Ambient idle-fade demonstration cycle; yields immediately on any real pointer activity.
  ambientCycle = gsap.timeline({ repeat: -1 });
  ambientCycle.call(() => {
    player.classList.remove('is-idle');
    idleStatus.textContent = 'MOUSE ACTIVE';
  }, null, 0);
  ambientCycle.set(controls, { autoAlpha: 1, y: 0 }, 0);
  ambientCycle.set(chrome, { autoAlpha: 1 }, 0);
  ambientCycle.set(idleStatus, { autoAlpha: 0.72 }, 0);

  ambientCycle.call(() => {
    idleStatus.textContent = 'IDLE · FADING';
  }, null, DEMO_HOLD);
  ambientCycle.to(controls, { autoAlpha: 0, y: 14, duration: FADE_SECONDS, ease: 'power2.inOut' }, DEMO_HOLD);
  ambientCycle.to(chrome, { autoAlpha: 0, duration: FADE_SECONDS, ease: 'power2.inOut' }, DEMO_HOLD);
  ambientCycle.to(idleStatus, { autoAlpha: 0, duration: FADE_SECONDS * 0.8, ease: 'power2.inOut' }, DEMO_HOLD);

  const restEnd = DEMO_HOLD + FADE_SECONDS + 1.3;
  ambientCycle.call(() => {
    player.classList.remove('is-idle');
    idleStatus.textContent = 'MOUSE ACTIVE';
  }, null, restEnd);
  ambientCycle.to(controls, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, restEnd);
  ambientCycle.to(chrome, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, restEnd);
  ambientCycle.to(idleStatus, { autoAlpha: 0.72, duration: 0.6, ease: 'power2.out' }, restEnd);
}
