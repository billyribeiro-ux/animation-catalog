/**
 * Rostrum camera push. One paused GSAP timeline holds the whole pass: the camera head tracks
 * down the stand (proxy `move`), the viewfinder inset grows with the push (proxy `feed`), the
 * shot inside the feed crossfades from plate 04 to plate 05, and the viewfinder chrome exits
 * as the plate lands full-frame. Click .go to run it; .replay rewinds the same timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_START = 0.15; // seconds after the click when the head starts tracking
const MOVE_END = 1.7; // seconds when the head settles over plate 05
const FEED_START = 0.3; // seconds when the viewfinder inset starts growing
const FEED_END = 1.85; // seconds when the inset has filled the frame
const PUSH_SCALE = 1.45; // final zoom of the pushed-in plate
const FEED_W = 240; // inset size while parked
const FEED_H = 152;
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rig = document.querySelector('.rig');
const feed = document.querySelector('.feed');
const zoom = document.querySelector('.feedzoom');
const artB = document.querySelector('.art.b');
const chrome = document.querySelector('.feedchrome');
const shutter = document.querySelector('.shutter');
const moveOut = document.querySelector('[data-move]');
const stateOut = document.querySelector('[data-state]');
const frameOut = document.querySelector('[data-frame]');
const copyOld = document.querySelector('.copy.old');
const copyNew = document.querySelector('.copy.new');

const st = { move: 0, feed: 0, flash: 0 };
let travel = 200;
let from = { x: 0, y: 0, w: FEED_W, h: FEED_H };
let to = { x: 0, y: 0, w: 0, h: 0 };

function measure() {
  const r = stage.getBoundingClientRect();
  to = { x: r.left, y: r.top, w: r.width, h: r.height };
  from = { x: r.right - FEED_W - 22, y: r.bottom - FEED_H - 40, w: FEED_W, h: FEED_H };
  travel = r.height * 0.46;
}

function applyMove() {
  gsap.set(rig, { y: st.move * travel });
  moveOut.textContent = String(Math.round(st.move * 100)).padStart(3, '0');
  stateOut.textContent = st.move < 0.02 ? 'HOLD' : st.move > 0.98 ? 'SET' : 'TRACK';
}

function applyFeed() {
  gsap.set(feed, {
    left: from.x + (to.x - from.x) * st.feed,
    top: from.y + (to.y - from.y) * st.feed,
    width: from.w + (to.w - from.w) * st.feed,
    height: from.h + (to.h - from.h) * st.feed,
  });
  gsap.set(zoom, { scale: 1 + (PUSH_SCALE - 1) * st.feed });
}

function applyFlash() {
  gsap.set(shutter, { opacity: st.flash });
  frameOut.textContent = st.flash > 0.45 ? 'FR 013 · 24 FPS' : 'FR 012 · 24 FPS';
}

measure();
applyMove();
applyFeed();

const tl = gsap.timeline({ paused: true });
tl.fromTo(st, { move: 0 }, { move: 1, duration: MOVE_END - MOVE_START, ease: 'power2.inOut', onUpdate: applyMove }, MOVE_START)
  .fromTo(st, { feed: 0 }, { feed: 1, duration: FEED_END - FEED_START, ease: 'power1.in', onUpdate: applyFeed }, FEED_START)
  .fromTo(artB, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'none', immediateRender: false }, 0.55)
  .fromTo(st, { flash: 0 }, { flash: 0.85, duration: 0.09, ease: 'none', onUpdate: applyFlash }, 0.1)
  .to(st, { flash: 0, duration: 0.16, ease: 'none', onUpdate: applyFlash }, 0.2)
  .fromTo(chrome, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.25, ease: 'none', immediateRender: false }, 1.6)
  .fromTo(feed, { borderColor: 'rgba(241,232,216,0.85)' }, { borderColor: 'rgba(241,232,216,0)', duration: 0.25, ease: 'none', immediateRender: false }, 1.6)
  .fromTo(copyOld, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power1.in', immediateRender: false }, 1.4)
  .fromTo(copyNew, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out', immediateRender: false }, 1.66);

document.querySelector('.go').addEventListener('click', () => {
  if (tl.isActive()) return;
  measure();
  tl.restart();
});
document.querySelector('.replay').addEventListener('click', () => {
  tl.pause(0);
  applyMove();
  applyFeed();
});
window.addEventListener('resize', () => {
  measure();
  if (tl.progress() === 0) {
    applyMove();
    applyFeed();
  }
});
