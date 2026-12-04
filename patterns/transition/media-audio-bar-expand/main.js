/**
 * Mini-bar to now-playing expansion. The docked bottom bar is the collapsed state of a
 * full-screen player: choosing expand grows the panel from bar height to the viewport with
 * an even in-out while the mini row hands over to the large artwork and type. Collapsing
 * runs the same path back. A simulated playhead keeps both states alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the expansion in either direction
const EASE = 'power2.inOut'; // steady enough that the middle of the growth stays on screen
const BAR_H = 76; // px height of the docked mini bar
const TRACK_LEN = 228; // track length in seconds (3:48)
const START_AT = 72; // playhead position when the page opens (1:12)
// ---------------------------------------------------------------------------------------------

const np = document.querySelector('[data-np]');
const mini = document.querySelector('[data-mini]');
const full = document.querySelector('[data-full]');
const timeMini = document.querySelector('[data-time]');
const timeFull = document.querySelector('[data-time2]');
const fill = document.querySelector('[data-fill]');

const play = { t: START_AT };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let last = 0;
gsap.ticker.add((time) => {
  const dt = Math.min(0.1, time - last);
  last = time;
  if (np.classList.contains('playing')) {
    play.t = (play.t + dt) % TRACK_LEN;
    const label = fmt(play.t);
    timeMini.textContent = label;
    timeFull.textContent = label;
    fill.style.transform = `scaleX(${play.t / TRACK_LEN})`;
  }
});

document.querySelectorAll('[data-toggle-play]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const playing = np.classList.toggle('playing');
    document.querySelectorAll('[data-toggle-play]').forEach((b) => b.setAttribute('aria-label', playing ? 'Pause' : 'Play'));
  });
});

let open = false;
function setOpen(state) {
  if (state === open) return;
  open = state;
  if (state) {
    gsap.to(np, { height: '100vh', borderRadius: 0, duration: DURATION, ease: EASE });
    gsap.to(mini, { autoAlpha: 0, y: -12, duration: 0.45, ease: 'power2.in' });
    gsap.fromTo(full, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.7, delay: DURATION * 0.38, ease: 'power2.out' });
    gsap.fromTo('.full-copy', { y: 34 }, { y: 0, duration: 1.0, delay: DURATION * 0.35, ease: 'power3.out' });
    gsap.fromTo('.art-big', { scale: 0.94, y: 26 }, { scale: 1, y: 0, duration: 1.3, delay: DURATION * 0.3, ease: 'power3.out' });
  } else {
    gsap.to(np, { height: BAR_H, borderRadius: '16px 16px 0 0', duration: DURATION, ease: EASE });
    gsap.to(full, { autoAlpha: 0, duration: 0.4, ease: 'power2.in' });
    gsap.fromTo(mini, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: DURATION * 0.45, ease: 'power2.out' });
  }
}

document.querySelector('[data-expand]').addEventListener('click', () => setOpen(true));
document.querySelector('[data-collapse]').addEventListener('click', () => setOpen(false));
mini.addEventListener('click', (e) => {
  if (!e.target.closest('button')) setOpen(true);
});
