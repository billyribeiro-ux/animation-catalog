/**
 * Multi-step file upload card that transitions smoothly from uploading progress bar
 * through a rotating SHA-256 checksum verification spinner into a completed check badge.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const UPLOAD_DURATION = 0.95; // seconds for the 0-100% progress bar transfer
const VERIFY_DURATION = 1.15; // seconds spent verifying the SHA-256 checksum
const COMPLETE_DURATION = 0.45; // seconds for the check badge morph and stroke draw
const FILE_SIZE_MB = 48.4; // artifact size displayed in the live byte readout
const FINAL_DIGEST = '9f4c82b1e0a7d3f5c84a20e1'; // verified SHA-256 prefix
// ---------------------------------------------------------------------------------------------

const orb = document.querySelector('[data-orb]');
const iconUpload = document.querySelector('[data-icon-upload]');
const iconSpinner = document.querySelector('[data-icon-spinner]');
const iconCheck = document.querySelector('[data-icon-check]');
const checkPath = document.querySelector('[data-check-path]');
const bytesEl = document.querySelector('[data-bytes]');
const statePill = document.querySelector('[data-state-pill]');
const stageCopy = document.querySelector('[data-stage-copy]');
const pctEl = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');
const shimmer = document.querySelector('[data-shimmer]');
const hashEl = document.querySelector('[data-hash]');
const noteEl = document.querySelector('[data-note]');
const btn = document.querySelector('[data-upload-btn]');
const steps = [...document.querySelectorAll('[data-step]')];

const HEX = '0123456789abcdef';
let activeTl = null;
let spinTween = null;
let shimmerTween = null;

function setStepStates(states) {
  steps.forEach((step, idx) => {
    step.classList.remove('is-active', 'is-verifying', 'is-done');
    const num = step.querySelector('.step-num');
    if (states[idx] === 'done') {
      step.classList.add('is-done');
      num.textContent = '✓';
    } else if (states[idx] === 'active') {
      step.classList.add('is-active');
      num.textContent = String(idx + 1);
    } else if (states[idx] === 'verifying') {
      step.classList.add('is-verifying');
      num.textContent = '2';
    } else {
      num.textContent = String(idx + 1);
    }
  });
}

function resetState() {
  if (activeTl) activeTl.kill();
  if (spinTween) spinTween.kill();
  if (shimmerTween) shimmerTween.kill();

  gsap.set(fill, { scaleX: 0, background: 'linear-gradient(90deg, #2563eb, #3b82f6)' });
  gsap.set(orb, { backgroundColor: '#f1efe9', borderColor: 'rgba(22, 21, 19, 0.08)', scale: 1 });
  gsap.set(iconUpload, { opacity: 1, y: 0, scale: 1 });
  gsap.set(iconSpinner, { opacity: 0, scale: 0.7, rotation: 0 });
  gsap.set(iconCheck, { opacity: 0, scale: 0.7 });
  gsap.set(checkPath, { drawSVG: '0%' });
  gsap.set(statePill, { backgroundColor: '#f1efe9', color: '#544f45' });

  bytesEl.textContent = `0.0 MB / ${FILE_SIZE_MB.toFixed(1)} MB · Ready to upload`;
  statePill.textContent = 'Queued';
  stageCopy.textContent = 'Waiting for transfer confirmation';
  pctEl.textContent = '0%';
  hashEl.textContent = 'pending transfer...';
  noteEl.textContent = 'Signed upload · TLS 1.3 · chunked 4 MB parts';
  btn.textContent = 'Start Upload';
  setStepStates(['idle', 'idle', 'idle']);
}

function startUpload() {
  resetState();

  const progress = { value: 0 };
  const verify = { value: 0 };

  shimmerTween = gsap.fromTo(
    shimmer,
    { xPercent: -100 },
    { xPercent: 100, duration: 0.9, ease: 'none', repeat: -1 }
  );

  activeTl = gsap.timeline();

  // Stage 1: Uploading progress bar
  activeTl
    .call(() => {
      setStepStates(['active', 'idle', 'idle']);
      statePill.textContent = 'Uploading';
      stageCopy.textContent = 'Streaming 12 encrypted chunks to edge bucket...';
      btn.textContent = 'Uploading...';
      gsap.to(statePill, { backgroundColor: '#dbeafe', color: '#1d4ed8', duration: 0.25 });
      gsap.to(orb, { backgroundColor: '#eff6ff', borderColor: 'rgba(37, 99, 235, 0.28)', duration: 0.25 });
    }, null, 0)
    .to(
      progress,
      {
        value: 1,
        duration: UPLOAD_DURATION,
        ease: 'power2.inOut',
        onUpdate() {
          const p = progress.value;
          gsap.set(fill, { scaleX: p });
          pctEl.textContent = `${Math.round(p * 100)}%`;
          bytesEl.textContent = `${(p * FILE_SIZE_MB).toFixed(1)} MB / ${FILE_SIZE_MB.toFixed(1)} MB · 51.2 MB/s`;
        },
      },
      0
    );

  // Stage 2: Checksum verification spinner
  const verifyAt = UPLOAD_DURATION;
  activeTl
    .call(() => {
      setStepStates(['done', 'verifying', 'idle']);
      statePill.textContent = 'Verifying SHA-256';
      stageCopy.textContent = 'Computing cryptographic digest against manifest...';
      bytesEl.textContent = `${FILE_SIZE_MB.toFixed(1)} MB uploaded · Validating integrity`;
      btn.textContent = 'Verifying...';
      spinTween = gsap.to(iconSpinner, { rotation: 360, duration: 0.85, ease: 'none', repeat: -1 });
    }, null, verifyAt)
    .to(iconUpload, { opacity: 0, y: -10, scale: 0.75, duration: 0.22, ease: 'power2.in' }, verifyAt)
    .to(iconSpinner, { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(1.7)' }, verifyAt + 0.08)
    .to(orb, { backgroundColor: '#fffbeb', borderColor: 'rgba(217, 119, 6, 0.38)', duration: 0.28 }, verifyAt)
    .to(statePill, { backgroundColor: '#fef3c7', color: '#b45309', duration: 0.25 }, verifyAt)
    .to(fill, { background: 'linear-gradient(90deg, #d97706, #f59e0b)', duration: 0.3 }, verifyAt)
    .to(
      verify,
      {
        value: 1,
        duration: VERIFY_DURATION,
        ease: 'none',
        onUpdate() {
          const locked = Math.floor(verify.value * FINAL_DIGEST.length);
          let out = FINAL_DIGEST.slice(0, locked);
          for (let i = locked; i < FINAL_DIGEST.length; i++) {
            out += HEX[(i * 7 + Math.floor(verify.value * 40)) % HEX.length];
          }
          hashEl.textContent = `sha256:${out}...`;
          pctEl.textContent = 'Verifying';
        },
      },
      verifyAt
    );

  // Stage 3: Completed check badge
  const completeAt = verifyAt + VERIFY_DURATION;
  activeTl
    .call(() => {
      if (spinTween) spinTween.kill();
      if (shimmerTween) shimmerTween.kill();
      gsap.set(shimmer, { opacity: 0 });
      setStepStates(['done', 'done', 'done']);
      statePill.textContent = 'Completed';
      stageCopy.textContent = 'Artifact verified and published to registry';
      pctEl.textContent = '100% ✓';
      bytesEl.textContent = `${FILE_SIZE_MB.toFixed(1)} MB · Checksum matched`;
      hashEl.textContent = `sha256:${FINAL_DIGEST} · match`;
      noteEl.textContent = 'Immutable digest locked · Ready for deployment';
      btn.textContent = 'Upload Another';
    }, null, completeAt)
    .to(iconSpinner, { opacity: 0, scale: 0.5, duration: 0.18, ease: 'power2.in' }, completeAt)
    .to(
      orb,
      {
        backgroundColor: '#059669',
        borderColor: '#059669',
        scale: 1.08,
        duration: 0.24,
        ease: 'back.out(2.2)',
      },
      completeAt + 0.04
    )
    .to(orb, { scale: 1, duration: 0.2, ease: 'power2.out' }, completeAt + 0.28)
    .to(iconCheck, { opacity: 1, scale: 1, duration: 0.2 }, completeAt + 0.08)
    .to(checkPath, { drawSVG: '100%', duration: COMPLETE_DURATION, ease: 'power3.out' }, completeAt + 0.1)
    .to(statePill, { backgroundColor: '#d1fae5', color: '#047857', duration: 0.25 }, completeAt)
    .to(fill, { background: 'linear-gradient(90deg, #059669, #10b981)', duration: 0.3 }, completeAt);
}

btn.addEventListener('click', startUpload);
resetState();
