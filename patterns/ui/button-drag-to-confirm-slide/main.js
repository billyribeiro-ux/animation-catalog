/**
 * Slide-to-confirm button.
 *
 * The knob is dragged along the track: the fill and the hint follow the pointer, releasing
 * past the commit threshold locks the control into its confirmed state and draws a check
 * mark, releasing early springs the knob back with an ease-out bounce.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_W = 304; // fixed track width in px
const KNOB_W = 56; // knob diameter in px
const PAD = 4; // track padding in px
const COMMIT_AT = 0.94; // fraction of the travel past which the drag commits
const SPRING_BACK = 0.75; // seconds of the early-release spring
const DRAG_PX = TRACK_W - PAD * 2 - KNOB_W; // 240 px, matches the verifier's drag distance
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-slide]');
const fill = document.querySelector('[data-fill]');
const hint = document.querySelector('[data-hint]');
const knob = document.querySelector('[data-knob]');
const checkPath = document.querySelector('[data-check]');
const done = document.querySelector('[data-done]');
const resetBtn = document.querySelector('[data-reset]');

const state = { x: 0 };
let travel = DRAG_PX;
let dragging = false;
let committed = false;
let startX = 0;
let baseX = 0;

const CHECK_LEN = checkPath.getTotalLength();
gsap.set(checkPath, { strokeDasharray: CHECK_LEN, strokeDashoffset: CHECK_LEN });

function apply() {
  const p = travel ? Math.min(1, state.x / travel) : 0;
  gsap.set(knob, { x: state.x });
  fill.style.width = `${state.x + KNOB_W}px`;
  gsap.set(hint, { opacity: 1 - p * 0.95, x: state.x * 0.18 });
}

function commit() {
  committed = true;
  dragging = false;
  track.classList.add('is-committed');
  gsap.to(state, { x: travel, duration: 0.28, ease: 'power2.out', onUpdate: apply });
  gsap.to(hint, { opacity: 0, duration: 0.2, onComplete: () => gsap.set(hint, { display: 'none' }) });
  gsap.fromTo(done, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', delay: 0.14 });
  gsap.to(checkPath, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut', delay: 0.18 });
  gsap.fromTo(knob, { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.inOut' });
  resetBtn.hidden = false;
}

function springBack() {
  gsap.to(state, { x: 0, duration: SPRING_BACK, ease: 'back.out(1.6)', overwrite: true, onUpdate: apply });
}

knob.addEventListener('pointerdown', (event) => {
  if (committed) return;
  dragging = true;
  startX = event.clientX;
  baseX = state.x;
  knob.setPointerCapture(event.pointerId);
  gsap.killTweensOf(state);
  event.preventDefault();
});

knob.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  state.x = Math.max(0, Math.min(travel, baseX + (event.clientX - startX)));
  apply();
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  if (state.x / travel >= COMMIT_AT) commit();
  else springBack();
};
knob.addEventListener('pointerup', release);
knob.addEventListener('pointercancel', release);

resetBtn.addEventListener('click', () => {
  committed = false;
  track.classList.remove('is-committed');
  resetBtn.hidden = true;
  gsap.set(hint, { display: '', opacity: 1, x: 0 });
  gsap.set(done, { autoAlpha: 0 });
  gsap.set(checkPath, { strokeDashoffset: CHECK_LEN });
  gsap.to(state, { x: 0, duration: 0.5, ease: 'power3.inOut', onUpdate: apply });
});

const measure = () => {
  travel = Math.max(60, track.clientWidth - PAD * 2 - KNOB_W);
  if (committed) state.x = travel;
  apply();
};
window.addEventListener('resize', measure);
measure();
