/**
 * Picture-in-picture dock. The theatre player measures itself, lifts out of the grid as a
 * fixed layer and glides into the bottom-right slot while the control bar yields to a mini
 * title chip. A placeholder panel fills the empty cell so the page never shows a hole, and
 * either "bring back" affordance runs the same path in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the trip to the corner
const EASE = 'power3.inOut';
const MINI_W = 320; // docked mini player width
const MINI_H = 180; // docked mini player height
const MARGIN = 24; // gap to the viewport edges when docked
// ---------------------------------------------------------------------------------------------

const cell = document.querySelector('[data-cell]');
const player = document.querySelector('[data-player]');
const video = document.querySelector('[data-video]');
const controls = document.querySelector('[data-controls]');
const chip = document.querySelector('[data-chip]');
const placeholder = document.querySelector('[data-placeholder]');
const fill = document.querySelector('[data-fill]');
const playBtn = document.querySelector('[data-play]');
let docked = false;

const started = video.play();
if (started) started.catch(() => {});

video.addEventListener('timeupdate', () => {
  if (video.duration) gsap.set(fill, { scaleX: video.currentTime / video.duration });
});

playBtn.addEventListener('click', () => {
  if (video.paused) {
    video.play().catch(() => {});
    playBtn.setAttribute('aria-label', 'Pause');
  } else {
    video.pause();
    playBtn.setAttribute('aria-label', 'Play');
  }
});

function dock() {
  if (docked) return;
  docked = true;
  const r = player.getBoundingClientRect();
  gsap.set(player, { position: 'fixed', left: r.left, top: r.top, width: r.width, height: r.height, zIndex: 40 });
  gsap.to(player, {
    left: window.innerWidth - MINI_W - MARGIN,
    top: window.innerHeight - MINI_H - MARGIN,
    width: MINI_W,
    height: MINI_H,
    borderRadius: 12,
    duration: DURATION,
    ease: EASE,
  });
  gsap.to(controls, { autoAlpha: 0, y: 8, duration: 0.5, ease: 'power2.in' });
  gsap.fromTo(chip, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, delay: DURATION * 0.55, ease: 'power2.out' });
  gsap.fromTo(placeholder, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8, delay: DURATION * 0.45, ease: 'power2.out' });
}

function undock() {
  if (!docked) return;
  docked = false;
  const r = cell.getBoundingClientRect();
  gsap.to(player, {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    borderRadius: 14,
    duration: DURATION,
    ease: EASE,
    onComplete: () => gsap.set(player, { clearProps: 'position,left,top,width,height,zIndex' }),
  });
  gsap.to(controls, { autoAlpha: 1, y: 0, duration: 0.5, delay: DURATION * 0.5, ease: 'power2.out' });
  gsap.to(chip, { autoAlpha: 0, duration: 0.4 });
  gsap.to(placeholder, { autoAlpha: 0, duration: 0.35 });
}

document.querySelector('[data-pip]').addEventListener('click', dock);
document.querySelectorAll('[data-restore]').forEach((b) => b.addEventListener('click', undock));
