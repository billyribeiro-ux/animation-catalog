/**
 * Bolted brass letters. Every letter hangs plumb on its wall bolt; on the clock, one after
 * another swings up and cinches flush while its cast shadow collapses from a soft pool to a
 * crisp seam. The whole sequence is a pure function of a loop time that starts when the
 * fonts are ready, so the page can be captured, seeked or looped at any moment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HANG_HOLD = 1.35;       // seconds all letters hang before the first one mounts
const STAGGER = 0.09;         // seconds between one letter starting its swing and the next
const SWING = 0.62;           // seconds for one letter to cinch flush
const RELEASE_AT = 6.4;       // seconds into the loop when the letters are let down again
const RELEASE_STAGGER = 0.05; // seconds between letters coming off
const RELEASE_SWING = 0.85;   // seconds for one letter to fall back to its hang
const LOOP = 8.2;             // seconds around the whole cycle
const HANGS = [-18, -11, -15, -20, -9, -14, -7, -17, -11, -8]; // resting hang per letter, deg
// ---------------------------------------------------------------------------------------------

const letters = [...document.querySelectorAll('.ltr')];
const faces = letters.map((el) => el.querySelector('.fc'));
const shadows = letters.map((el) => el.querySelector('.sh'));
const root = document.documentElement;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Damped cosine: 0 at rest, rises past 1 with one small bounce, settles on 1.
const swing = (local, k, w) => 1 - Math.exp(-k * local) * Math.cos(w * local);

function pose(t) {
  for (let i = 0; i < letters.length; i++) {
    const hang = HANGS[i];
    let theta = hang;
    if (t >= RELEASE_AT) {
      theta = hang * swing(clamp01((t - RELEASE_AT - i * RELEASE_STAGGER) / RELEASE_SWING), 4.5, 6);
    } else if (t >= HANG_HOLD) {
      theta = hang * (1 - swing(clamp01((t - HANG_HOLD - i * STAGGER) / SWING), 5.5, 7));
    }
    faces[i].style.transform = `rotate(${theta.toFixed(2)}deg)`;
    // The shadow swings with the letter and, while it stands off the wall, spreads and softens.
    const k = Math.min(1, Math.abs(theta) / 20);
    shadows[i].style.transform =
      `translate(${(3 + k * 14).toFixed(1)}px, ${(4 + k * 20).toFixed(1)}px) rotate(${theta.toFixed(2)}deg)`;
    shadows[i].style.filter = `blur(${(1.5 + k * 12).toFixed(1)}px)`;
    shadows[i].style.opacity = (0.3 + k * 0.28).toFixed(2);
  }
}

function fit() {
  const u = Math.max(0.3, Math.min(1.25, Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
  root.style.setProperty('--u', u.toFixed(3));
}
window.addEventListener('resize', fit);
fit();

let t0 = null;
function frame(now) {
  if (t0 !== null) pose(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}
pose(0);
requestAnimationFrame(frame);
// Time zero latches with the fonts, matching the gate's own clock.
document.fonts.ready.then(() => {
  t0 = performance.now();
});
