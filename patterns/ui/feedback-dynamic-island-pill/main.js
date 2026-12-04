/**
 * Dynamic-island pill. A top-centered dark pill morphs between a compact now-playing sliver
 * (art, live equalizer, elapsed time) and an expanded player card (art, title, progress,
 * transport controls): width, height and radius tween together while the two contents
 * crossfade. Click the pill to toggle; the play button pauses without collapsing it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COMPACT = { w: 184, h: 40 };
const EXPANDED = { w: 404, h: 136 };
const MORPH_DURATION = 1.15; // seconds the pill takes to morph between its two shapes
const TRACK = 214;           // track length in seconds
const START_AT = 84;         // seconds into the track when the page opens
// ---------------------------------------------------------------------------------------------

const island = document.querySelector('[data-island]');
const compact = document.querySelector('[data-compact]');
const expanded = document.querySelector('[data-expanded]');
const miniEl = document.querySelector('[data-mini]');
const nowEl = document.querySelector('[data-now]');
const restEl = document.querySelector('[data-rest]');
const progEl = document.querySelector('[data-prog]');
const playBtn = document.querySelector('[data-play]');
const playIcon = document.querySelector('[data-icon-play]');
const pauseIcon = document.querySelector('[data-icon-pause]');

let open = false;
let playing = true;

gsap.set(expanded, { autoAlpha: 0 });

function toggle(force) {
  open = typeof force === 'boolean' ? force : !open;
  island.setAttribute('aria-expanded', String(open));
  gsap.to(island, {
    width: open ? EXPANDED.w : COMPACT.w,
    height: open ? EXPANDED.h : COMPACT.h,
    borderRadius: open ? 30 : 999,
    duration: MORPH_DURATION,
    ease: open ? 'expo.out' : 'expo.inOut',
  });
  gsap.to(compact, {
    autoAlpha: open ? 0 : 1,
    scale: open ? 0.55 : 1,
    duration: open ? 0.3 : 0.45,
    ease: 'power2.out',
    transformOrigin: '50% 50%',
  });
  gsap.to(expanded, {
    autoAlpha: open ? 1 : 0,
    scale: open ? 1 : 0.7,
    duration: open ? 0.6 : 0.35,
    delay: open ? 0.16 : 0,
    ease: 'power3.out',
  });
}

island.addEventListener('click', () => toggle());
island.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
  }
});

document.querySelectorAll('.ctl').forEach((btn) => {
  btn.addEventListener('click', (event) => event.stopPropagation());
});

playBtn.addEventListener('click', () => {
  playing = !playing;
  island.classList.toggle('paused', !playing);
  pauseIcon.style.display = playing ? 'block' : 'none';
  playIcon.style.display = playing ? 'none' : 'block';
  playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
});

const fmt = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

let elapsed = START_AT;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) elapsed = (elapsed + dt) % TRACK;
  const text = fmt(elapsed);
  miniEl.textContent = text;
  nowEl.textContent = text;
  restEl.textContent = `-${fmt(TRACK - elapsed)}`;
  progEl.style.transform = `scaleX(${(elapsed / TRACK).toFixed(4)})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
