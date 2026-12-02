/**
 * Marquee that pauses on hover. One endless tween drives a track that holds two copies of the
 * shelf. Hovering the shelf eases the tween's timeScale to zero, so it glides to a stop
 * instead of halting, and eases back up to full speed when the pointer leaves. While it is
 * still, the print under the pointer steps forward and the rest fade back. A header button
 * can hold the shelf still for good.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 70; // px the shelf travels per second
const PAUSE = 0.7; // seconds to glide to a stop
const RESUME = 0.9; // seconds to get back up to speed
const PAUSE_EASE = 'power3.out';
const RESUME_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const shelf = document.querySelector('[data-marquee]');
const track = shelf.querySelector('[data-track]');
const hold = document.querySelector('[data-toggle]');
const holdLabel = hold.querySelector('[data-toggle-label]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A second copy of the shelf makes the loop seamless: the track is twice as wide as one copy,
// so shifting it by half its own width lands exactly where it started.
track.appendChild(track.firstElementChild.cloneNode(true)).setAttribute('aria-hidden', 'true');

const roll = gsap.to(track, {
  xPercent: -50,
  ease: 'none',
  duration: track.scrollWidth / 2 / SPEED,
  repeat: -1,
  paused: reduced, // with reduced motion the shelf simply does not move
});

let pinned = false;

function setRunning(running) {
  shelf.classList.toggle('is-still', !running);
  if (reduced) return;
  gsap.to(roll, {
    timeScale: running ? 1 : 0,
    duration: running ? RESUME : PAUSE,
    ease: running ? RESUME_EASE : PAUSE_EASE,
    overwrite: true,
  });
}

function sync() {
  hold.classList.toggle('is-paused', pinned);
  hold.setAttribute('aria-pressed', String(pinned));
  hold.setAttribute('aria-label', pinned ? 'Play the shelf' : 'Pause the shelf');
  holdLabel.textContent = pinned ? 'Play' : 'Pause';
}

hold.addEventListener('click', () => {
  pinned = !pinned;
  sync();
  setRunning(!pinned && !shelf.matches(':hover'));
});
shelf.addEventListener('pointerenter', () => setRunning(false));
shelf.addEventListener('pointerleave', () => setRunning(!pinned));
