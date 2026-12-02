/**
 * Trash shake icon: clicking hinges the lid open, drops a file token into the bin, and drives
 * a damped horizontal + rotational rattle with flanking motion arcs before snapping shut.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const LID_ANGLE = -38; // degrees the hinged lid swings open
const SHAKE_PX = 9; // maximum horizontal shake excursion in pixels
const SHAKE_DEG = 10; // maximum tilt in degrees while rattling
const SHAKE_STEP = 0.16; // seconds per shake beat
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-trash-btn]');
const canister = document.querySelector('[data-canister]');
const lid = document.querySelector('[data-lid]');
const bodyPath = document.querySelector('[data-body]');
const ribs = [...document.querySelectorAll('[data-rib]')];
const fileChip = document.querySelector('[data-file-chip]');
const glow = document.querySelector('[data-glow]');
const shakeLines = [...document.querySelectorAll('[data-shake-lines] path')];
const fileRow = document.querySelector('[data-file-row]');
const filePill = document.querySelector('[data-file-pill]');
const fileMeta = document.querySelector('[data-file-meta]');
const quota = document.querySelector('[data-quota]');
const title = document.querySelector('[data-action-title]');
const sub = document.querySelector('[data-action-sub]');

gsap.set(canister, { svgOrigin: '58 94' });
gsap.set(lid, { svgOrigin: '84 33' });
gsap.set(shakeLines, { drawSVG: '50% 50%', opacity: 0 });

let deleted = false;
let activeTl = null;

function playDelete() {
  if (activeTl) activeTl.kill();

  if (deleted) {
    // Reset cleanly so the interaction can be replayed on subsequent clicks.
    deleted = false;
    gsap.set(canister, { x: 0, rotation: 0 });
    gsap.set(lid, { rotation: 0, y: 0 });
    gsap.set(fileChip, { y: 0, opacity: 0, scale: 1 });
    gsap.set(glow, { opacity: 0 });
    gsap.set(bodyPath, { stroke: '#f4efe8', fill: '#26211d' });
    gsap.set(ribs, { stroke: '#a39a8e' });
    fileRow.classList.remove('is-deleted');
    filePill.textContent = 'Selected';
    fileMeta.textContent = '1.8 GB · Modified 12m ago';
    quota.textContent = '42.8 GB used';
    title.textContent = 'Remove Render Cache';
    sub.textContent = 'Click the bin to discard the selected intermediate pass.';
    return;
  }

  deleted = true;
  const tl = gsap.timeline();
  activeTl = tl;

  // Phase 1: hinge lid open, drop file token inside, ignite coral danger glow.
  tl.to(glow, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0)
    .to(bodyPath, { stroke: '#ef4444', fill: '#331717', duration: 0.3 }, 0)
    .to(ribs, { stroke: '#f87171', duration: 0.3 }, 0)
    .to(lid, { rotation: LID_ANGLE, y: -3, duration: 0.32, ease: 'back.out(1.8)' }, 0)
    .fromTo(
      fileChip,
      { y: -6, opacity: 1, scale: 1 },
      { y: 40, opacity: 0, scale: 0.55, duration: 0.48, ease: 'power2.in' },
      0.14
    );

  // Phase 2: damped horizontal & rotational canister shake + flanking motion lines.
  const beats = [1, -0.92, 0.78, -0.62, 0.44, -0.26, 0.12, 0];
  let t = 0.34;
  beats.forEach((amp, index) => {
    const ease = index === beats.length - 1 ? 'power2.out' : 'sine.inOut';
    tl.to(
      canister,
      { x: amp * SHAKE_PX, rotation: amp * SHAKE_DEG, duration: SHAKE_STEP, ease },
      t
    );
    t += SHAKE_STEP;
  });

  [0.36, 0.88].forEach((burstAt) => {
    tl.fromTo(
      shakeLines,
      { drawSVG: '50% 50%', opacity: 0 },
      { drawSVG: '0% 100%', opacity: 0.95, duration: 0.28, ease: 'power2.out' },
      burstAt
    ).to(
      shakeLines,
      { drawSVG: '100% 100%', opacity: 0, duration: 0.3, ease: 'power2.in' },
      burstAt + 0.28
    );
  });

  // Phase 3: lid slams shut and row switches into deleted confirmation state.
  tl.to(lid, { rotation: 0, y: 0, duration: 0.36, ease: 'bounce.out' }, 1.28)
    .to(glow, { opacity: 0.35, duration: 0.5 }, 1.35)
    .call(
      () => {
        fileRow.classList.add('is-deleted');
        filePill.textContent = 'Trashed';
        fileMeta.textContent = '1.8 GB freed · Click bin to restore';
        quota.textContent = '41.0 GB used (-1.8 GB)';
        title.textContent = 'Moved to Trash';
        sub.textContent = 'Intermediate render discarded from scratch volume.';
      },
      null,
      1.2
    );
}

btn.addEventListener('click', playDelete);
