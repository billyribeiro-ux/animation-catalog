/**
 * Upload progress ring. One widget walks through three states: a dropzone, a determinate
 * radial progress ring with a live percentage and throughput readout, and a completed state
 * with a drawn check. Clicking the dropzone hands the stage to the ring, DrawSVG sweeps the
 * circle from 0 to 100% while the counter ticks, and a short timeline swaps in the done view.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_TIME = 0.32; // seconds for one view to hand over to the next
const UPLOAD_TIME = 2.2; // seconds for the ring to sweep from 0% to 100%
const BASE_SPEED = 96; // nominal throughput shown while uploading, in MB/s
const SPEED_WOBBLE = 14; // how far the throughput readout swings around the base
// ---------------------------------------------------------------------------------------------

const dropzone = document.querySelector('[data-dropzone]');
const progressView = document.querySelector('[data-progress]');
const doneView = document.querySelector('[data-done]');
const bar = document.querySelector('[data-bar]');
const pct = document.querySelector('[data-pct]');
const speed = document.querySelector('[data-speed]');
const doneCheck = document.querySelector('[data-donecheck]');

let uploading = false;

gsap.set(bar, { drawSVG: '0%' });
gsap.set(doneCheck, { drawSVG: '0%' });
gsap.set([progressView, doneView], { autoAlpha: 0 });

function startUpload() {
  if (uploading) return;
  uploading = true;

  gsap
    .timeline()
    .to(dropzone, { autoAlpha: 0, scale: 0.96, duration: SWAP_TIME, ease: 'power2.in' }, 0)
    .set(progressView, { autoAlpha: 1 }, SWAP_TIME * 0.55)
    .fromTo(progressView, { scale: 0.94 }, { scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, SWAP_TIME * 0.55)
    .fromTo(
      bar,
      { drawSVG: '0%' },
      {
        drawSVG: '100%',
        duration: UPLOAD_TIME,
        ease: 'power1.inOut',
        onUpdate() {
          const p = this.progress();
          pct.textContent = `${Math.round(p * 100)}%`;
          speed.textContent = `${(BASE_SPEED + Math.sin(p * 38) * SPEED_WOBBLE).toFixed(0)} MB/s · 248 MB`;
        },
      },
      SWAP_TIME + 0.12
    )
    .add(showDone, `+=${0.06}`);
}

function showDone() {
  gsap
    .timeline({
      onComplete() {
        uploading = false;
      },
    })
    .to(progressView, { autoAlpha: 0, scale: 0.95, duration: SWAP_TIME, ease: 'power2.in' }, 0)
    .set(doneView, { autoAlpha: 1 }, SWAP_TIME * 0.5)
    .fromTo(doneView, { scale: 0.96 }, { scale: 1, duration: 0.55, ease: 'back.out(1.7)' }, SWAP_TIME * 0.5)
    .fromTo(
      doneView.querySelector('.done-badge'),
      { scale: 0.4, rotation: -14 },
      { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(2.1)', transformOrigin: '50% 50%' },
      SWAP_TIME * 0.5
    )
    .fromTo(doneCheck, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.45, ease: 'power2.out' }, SWAP_TIME * 0.5 + 0.22)
    .fromTo(
      doneView.querySelectorAll('.done-copy, .done-actions'),
      { y: 10, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', stagger: 0.08 },
      SWAP_TIME * 0.5 + 0.15
    );
}

function reset() {
  gsap.set(bar, { drawSVG: '0%' });
  gsap.set(doneCheck, { drawSVG: '0%' });
  pct.textContent = '0%';
  gsap
    .timeline()
    .to(doneView, { autoAlpha: 0, scale: 0.96, duration: SWAP_TIME, ease: 'power2.in' }, 0)
    .set(dropzone, { scale: 1 })
    .to(dropzone, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, SWAP_TIME * 0.5);
}

dropzone.addEventListener('click', startUpload);
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') startUpload();
});
document.querySelector('[data-reset]').addEventListener('click', reset);
