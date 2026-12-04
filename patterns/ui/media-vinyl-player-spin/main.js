/**
 * Vinyl player. Pressing play slides the mini vinyl out from behind the sleeve, seats the
 * tonearm on the record with a slow swing, and spins the disc continuously at 33⅓; pause
 * lifts the arm back to its rest and the disc stops where it is. A tiny equalizer and the
 * elapsed-time readout run while the record turns.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SECONDS = 1.8;    // seconds per full revolution (33⅓ RPM is 1.8)
const SLIDE = 56;            // px the disc slides out from behind the sleeve
const SLIDE_TIME = 1.1;      // seconds for that slide
const ARM_PLAY = 34;         // degrees — arm seated on the record
const ARM_REST = -14;        // degrees — arm parked off the record
const ARM_TIME = 1.7;        // seconds for the swing down
const SONG = 192;            // side length in seconds (3:12)
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const disc = document.querySelector('[data-disc]');
const arm = document.querySelector('[data-arm]');
const playButton = document.querySelector('[data-play]');
const iconPlay = document.querySelector('[data-icon-play]');
const iconPause = document.querySelector('[data-icon-pause]');
const elapsedLabel = document.querySelector('[data-elapsed]');
const fill = document.querySelector('[data-fill]');

const format = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

gsap.set(arm, { rotation: ARM_REST });
gsap.set(disc, { x: 0, rotation: 0 });

let playing = false;
let spin = null;
let elapsed = 0;
let last = performance.now();

function startPlayback() {
  playing = true;
  card.classList.add('playing');
  iconPlay.style.display = 'none';
  iconPause.style.display = 'block';
  playButton.setAttribute('aria-label', 'Pause');
  gsap.to(disc, { x: SLIDE, duration: SLIDE_TIME, ease: 'power3.out' });
  spin = gsap.to(disc, { rotation: '+=360', duration: SPIN_SECONDS, ease: 'none', repeat: -1 });
  gsap.to(arm, { rotation: ARM_PLAY, duration: ARM_TIME, ease: 'power2.inOut' });
}

function stopPlayback() {
  playing = false;
  card.classList.remove('playing');
  iconPlay.style.display = 'block';
  iconPause.style.display = 'none';
  playButton.setAttribute('aria-label', 'Play');
  if (spin) {
    spin.kill();
    spin = null;
  }
  gsap.to(arm, { rotation: ARM_REST, duration: 1.2, ease: 'power2.inOut' });
}

playButton.addEventListener('click', () => (playing ? stopPlayback() : startPlayback()));

function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (playing) {
    elapsed = (elapsed + dt) % SONG;
    fill.style.transform = 'scaleX(' + elapsed / SONG + ')';
    elapsedLabel.textContent = format(elapsed);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
