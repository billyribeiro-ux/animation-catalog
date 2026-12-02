/**
 * Form submit inline progress: submitting transitions the button into an inline progress
 * track that sweeps across its own width with a live percentage counter, then resolves
 * into a green confirmation state with a self-drawing SVG checkmark.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const UPLOAD_DURATION = 1.5; // seconds for the inline progress bar to sweep 0 -> 100%
const SWAP_DURATION = 0.32; // seconds for label slide transitions
const CHECK_DURATION = 0.42; // seconds to draw the completion checkmark
// ---------------------------------------------------------------------------------------------

const form = document.querySelector('[data-form]');
const submitBtn = document.querySelector('[data-submit]');
const fill = document.querySelector('[data-fill]');
const successFill = document.querySelector('[data-success]');
const idleRow = document.querySelector('[data-idle]');
const progressRow = document.querySelector('[data-progress]');
const doneRow = document.querySelector('[data-done]');
const stageText = document.querySelector('[data-stage-text]');
const pctEl = document.querySelector('[data-pct]');
const checkPath = document.querySelector('[data-check]');
const footNote = document.querySelector('[data-foot-note]');
const footState = document.querySelector('[data-foot-state]');

gsap.set(checkPath, { drawSVG: '0% 0%' });

let running = false;
let completed = false;
let tl = null;
const meter = { value: 0 };

function resetButton() {
  if (tl) tl.kill();
  running = false;
  completed = false;
  meter.value = 0;
  pctEl.textContent = '0%';
  stageText.textContent = 'Uploading edge bundles…';
  footNote.textContent = 'Ready · 18 edge nodes healthy';
  footState.textContent = 'Idle';
  gsap.set(fill, { scaleX: 0 });
  gsap.set(successFill, { opacity: 0 });
  gsap.set(idleRow, { opacity: 1, y: 0 });
  gsap.set(progressRow, { opacity: 0, y: 20 });
  gsap.set(doneRow, { opacity: 0, y: 20 });
  gsap.set(checkPath, { drawSVG: '0% 0%' });
}

function runSubmit() {
  if (running) return;
  if (completed) {
    resetButton();
    return;
  }
  running = true;
  meter.value = 0;
  footState.textContent = 'Uploading';

  tl = gsap.timeline({
    onComplete() {
      running = false;
      completed = true;
    },
  });

  tl.to(idleRow, { y: -22, opacity: 0, duration: SWAP_DURATION, ease: 'power2.in' }, 0)
    .to(progressRow, { y: 0, opacity: 1, duration: SWAP_DURATION, ease: 'power2.out' }, 0.1)
    .to(fill, { scaleX: 1, duration: UPLOAD_DURATION, ease: 'power1.inOut' }, 0.12)
    .to(
      meter,
      {
        value: 100,
        duration: UPLOAD_DURATION,
        ease: 'power1.inOut',
        onUpdate() {
          const pct = Math.round(meter.value);
          pctEl.textContent = `${pct}%`;
          if (pct < 45) {
            stageText.textContent = 'Uploading edge bundles…';
            footNote.textContent = 'Streaming 18.4 MB artifact to primary registry';
          } else if (pct < 85) {
            stageText.textContent = 'Verifying checksums…';
            footNote.textContent = 'Validating sha256 signatures across 18 nodes';
          } else {
            stageText.textContent = 'Switching traffic…';
            footNote.textContent = 'Warming edge caches before cutover';
          }
        },
      },
      0.12
    )
    .to(progressRow, { y: -20, opacity: 0, duration: 0.24, ease: 'power2.in' }, 0.12 + UPLOAD_DURATION)
    .to(successFill, { opacity: 1, duration: 0.28, ease: 'power2.out' }, 0.12 + UPLOAD_DURATION)
    .to(doneRow, { y: 0, opacity: 1, duration: 0.28, ease: 'power2.out' }, 0.18 + UPLOAD_DURATION)
    .to(
      checkPath,
      {
        drawSVG: '0% 100%',
        duration: CHECK_DURATION,
        ease: 'power2.out',
        onStart() {
          footNote.textContent = 'Release v4.12.0 live · click button to replay';
          footState.textContent = 'Live';
        },
      },
      0.22 + UPLOAD_DURATION
    );
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runSubmit();
});
submitBtn.addEventListener('click', (event) => {
  event.preventDefault();
  runSubmit();
});
