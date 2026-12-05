/**
 * Picture-in-picture. The pip button lifts the film out of the page: a thumbnail flies from
 * the stage to the nearest viewport corner and lands with a magnetic overshoot, while the
 * stage dims to a "playing elsewhere" state. The thumbnail can be grabbed and dragged; the
 * nearest corner dock lightens as it approaches, and on release it snaps magnetically into
 * that corner. Clicking the dimmed stage (or the expand chip) flies it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THUMB_W = 248; // thumbnail width
const THUMB_H = 140; // thumbnail height
const EDGE = 20; // gap the docked thumbnail keeps from the viewport corner
const FLIGHT = 1.15; // seconds of the flight to a corner
const SNAP_TIME = 0.7; // seconds of the magnetic snap after a drag
const CLIP = 520; // seconds of fake film; 8:40
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const pipBtn = document.querySelector('[data-pip]');
const miniPlay = document.querySelector('[data-mini-play]');
const thumb = document.querySelector('[data-thumb]');
const scrubFill = document.querySelector('[data-scrub]');
const thumbFill = document.querySelector('[data-thumb-fill]');
const timeEl = document.querySelector('[data-time]');
const docks = [...document.querySelectorAll('.dock')];

const state = { pip: false, playing: true, elapsed: 134, lastSec: -1 };
let bob = null;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function startBob() {
  killBob();
  bob = gsap.to(thumb, { y: 7, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}
function killBob() {
  if (bob) bob.kill();
  bob = null;
  gsap.set(thumb, { y: 0 });
}

function cornerFor(x, y) {
  return {
    left: x < window.innerWidth / 2 ? EDGE : window.innerWidth - THUMB_W - EDGE,
    top: y < window.innerHeight / 2 ? EDGE : window.innerHeight - THUMB_H - EDGE,
  };
}

function flyToCorner(cx, cy, duration, ease) {
  const c = cornerFor(cx, cy);
  return gsap.to(thumb, { left: c.left, top: c.top, duration, ease });
}

function enterPip() {
  if (state.pip) return;
  state.pip = true;
  const r = stage.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  gsap.set(thumb, {
    left: cx - THUMB_W / 2,
    top: cy - THUMB_H / 2,
    rotation: -2,
    autoAlpha: 1,
  });
  gsap.to(thumb, { rotation: 0, duration: 0.9, ease: 'power2.out' });
  flyToCorner(cx, cy, FLIGHT, 'back.out(1.15)').eventCallback('onComplete', startBob);
  stage.classList.add('is-pip');
}

function exitPip() {
  if (!state.pip) return;
  state.pip = false;
  killBob();
  gsap.killTweensOf(thumb, 'left,top');
  const r = stage.getBoundingClientRect();
  gsap.to(thumb, {
    left: r.left + r.width / 2 - THUMB_W / 2,
    top: r.top + r.height / 2 - THUMB_H / 2,
    rotation: -2,
    autoAlpha: 0,
    duration: 0.7,
    ease: 'power3.in',
  });
  stage.classList.remove('is-pip');
}

pipBtn.addEventListener('click', () => (state.pip ? exitPip() : enterPip()));
stage.addEventListener('click', (e) => {
  if (e.target.closest('.controls')) return;
  exitPip();
});
thumb.addEventListener('click', (e) => {
  if (e.target.closest('.t-expand')) exitPip();
});

// Grab the thumbnail: it follows the pointer, nearby corner docks light up, and on release
// it snaps into the nearest corner with a magnetic overshoot.
thumb.addEventListener('pointerdown', (e) => {
  if (!state.pip) return;
  e.preventDefault();
  killBob();
  gsap.killTweensOf(thumb, 'left,top,rotation');
  const r = thumb.getBoundingClientRect();
  const ox = e.clientX - r.left;
  const oy = e.clientY - r.top;
  document.body.classList.add('grabbing');

  const move = (ev) => {
    const x = Math.max(8, Math.min(window.innerWidth - THUMB_W - 8, ev.clientX - ox));
    const y = Math.max(8, Math.min(window.innerHeight - THUMB_H - 8, ev.clientY - oy));
    gsap.set(thumb, { left: x, top: y });
    const cx = x + THUMB_W / 2;
    const cy = y + THUMB_H / 2;
    docks.forEach((d) => {
      const dr = d.getBoundingClientRect();
      const near =
        Math.abs(cx - (dr.left + 8)) < 170 && Math.abs(cy - (dr.top + 8)) < 170;
      d.classList.toggle('is-near', near);
    });
  };
  const up = (ev) => {
    window.removeEventListener('pointermove', move);
    document.body.classList.remove('grabbing');
    docks.forEach((d) => d.classList.remove('is-near'));
    flyToCorner(ev.clientX, ev.clientY, SNAP_TIME, 'back.out(1.5)').eventCallback('onComplete', startBob);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up, { once: true });
});

miniPlay.addEventListener('click', () => {
  state.playing = !state.playing;
});

function frame(now) {
  const last = state.last || now;
  const dt = Math.min(0.25, (now - last) / 1000);
  state.last = now;
  if (state.playing) {
    state.elapsed += dt;
    if (state.elapsed >= CLIP) state.elapsed -= CLIP;
    const p = state.elapsed / CLIP;
    const sx = `scaleX(${p.toFixed(4)})`;
    scrubFill.style.transform = sx;
    thumbFill.style.transform = sx;
    const sec = Math.floor(state.elapsed);
    if (sec !== state.lastSec) {
      state.lastSec = sec;
      timeEl.textContent = `${fmt(state.elapsed)} / ${fmt(CLIP)}`;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
