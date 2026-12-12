/**
 * Model-box push-in. A wooden 1:25 model box sits on a table holding a live miniature of the
 * incoming page. One click: the copy steps aside, the camera pushes through the open front of
 * the box until the maquette fills the frame, and a short crossfade lands the full-size page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_RX = 8; // degrees the rig is tipped down at rest
const START_RY = -18; // degrees the rig is yawed at rest
const REST_SCALE = 1.25; // rig scale at rest; the box fills the right of the frame
const PUSH_Z = 660; // pixels the camera travels into the box
const PUSH_MS = 1.15; // seconds of the push
const END_RX = 4; // degrees of tip left once inside
const END_RY = -3; // degrees of yaw left once inside
const CROSS_AT = 1.32; // seconds in: the full-size page starts to arrive
const CROSS_MS = 0.34; // seconds of crossfade
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const rig = document.querySelector('[data-rig]');
const maqPage = document.querySelector('[data-maq-page]');
const sheetWrap = document.querySelector('[data-sheet-wrap]');
const sheetInner = document.querySelector('[data-sheet-inner]');
const sheet = document.querySelector('[data-sheet]');
const intro = document.querySelector('[data-intro]');

// The maquette is a live clone of the incoming page, scaled down on the box floor.
const clone = sheet.cloneNode(true);
clone.querySelector('[data-back]')?.remove();
clone.removeAttribute('data-sheet');
maqPage.appendChild(clone);

gsap.set(rig, {
  xPercent: -50,
  yPercent: -50,
  rotationX: START_RX,
  rotationY: START_RY,
  scale: REST_SCALE,
  z: 0,
  transformStyle: 'preserve-3d',
});
gsap.set(sheetWrap, { autoAlpha: 0 });
gsap.set(sheetInner, { scale: 1.045 });

const tl = gsap.timeline({ paused: true });
tl.to(intro, { autoAlpha: 0, y: -16, duration: 0.3, ease: 'power2.in' }, 0)
  .to(rig, { z: PUSH_Z, rotationY: END_RY, rotationX: END_RX, duration: PUSH_MS, ease: 'power2.in' }, 0.28)
  .to(scene, { autoAlpha: 0, duration: 0.26, ease: 'power1.out' }, CROSS_AT)
  .to(sheetWrap, { autoAlpha: 1, duration: CROSS_MS, ease: 'power1.out' }, CROSS_AT)
  .to(sheetInner, { scale: 1, duration: 0.5, ease: 'power2.out' }, CROSS_AT);

const toStart = () => {
  gsap.set(rig, { z: 0, rotationX: START_RX, rotationY: START_RY, scale: REST_SCALE });
  gsap.set(sheetWrap, { autoAlpha: 0 });
  gsap.set(sheetInner, { scale: 1.045 });
  gsap.set(scene, { autoAlpha: 1 });
  gsap.set(intro, { autoAlpha: 1, y: 0 });
};

document.querySelector('[data-go]').addEventListener('click', () => {
  toStart();
  tl.play(0);
});

document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  gsap.to(sheetWrap, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' });
  gsap.to(scene, { autoAlpha: 1, duration: 0.35, delay: 0.12 });
  gsap.to(rig, { z: 0, rotationX: START_RX, rotationY: START_RY, scale: REST_SCALE, duration: 0.6, ease: 'power3.inOut' });
  gsap.set(sheetInner, { scale: 1.045 });
  gsap.to(intro, { autoAlpha: 1, y: 0, duration: 0.35, delay: 0.3 });
});
