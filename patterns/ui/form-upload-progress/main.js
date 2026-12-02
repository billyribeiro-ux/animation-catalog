/**
 * Upload progress bar with tabular percentage readout.
 *
 * Clicking Start Upload runs a multi-phase GSAP timeline that emulates realistic chunked
 * transfer speed, animating the fill bar, travelling sheen, leading-edge glow, uploaded MB
 * counter and percentage readout before transitioning to a verified emerald completion state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_MB = 248.6; // file size displayed in MB
const UPLOAD_DURATION = 1.9; // total seconds for the upload sequence
const SHIMMER_DURATION = 0.95; // seconds per sheen pass across the bar
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const pill = document.querySelector('[data-pill]');
const pctEl = document.querySelector('[data-pct]');
const bytesEl = document.querySelector('[data-bytes]');
const speedEl = document.querySelector('[data-speed]');
const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const shimmer = document.querySelector('[data-shimmer]');
const glow = document.querySelector('[data-glow]');
const btn = document.querySelector('[data-upload-btn]');

const progress = { value: 0, rate: 0 };
let uploadTl = null;
let shimmerTween = null;

function render(p, rate) {
  const clamped = Math.max(0, Math.min(1, p));
  const pct = Math.round(clamped * 100);
  pctEl.textContent = String(pct);
  bytesEl.textContent = (clamped * TOTAL_MB).toFixed(1);
  gsap.set(fill, { scaleX: clamped });
  gsap.set(glow, { x: clamped * track.clientWidth });
  if (clamped > 0 && clamped < 1) {
    const remaining = Math.max(0.1, ((1 - clamped) * TOTAL_MB) / Math.max(40, rate));
    speedEl.textContent = `${Math.round(rate)} MB/s · ${remaining.toFixed(1)}s left`;
  }
}

function resetUpload() {
  if (uploadTl) uploadTl.kill();
  if (shimmerTween) shimmerTween.kill();
  progress.value = 0;
  progress.rate = 0;
  card.classList.remove('is-running', 'is-done');
  pill.textContent = 'Ready';
  speedEl.textContent = 'Awaiting transfer';
  btn.textContent = 'Start Upload';
  gsap.set(glow, { opacity: 0 });
  gsap.set(shimmer, { xPercent: -100 });
  render(0, 0);
}

function startUpload() {
  resetUpload();
  card.classList.add('is-running');
  pill.textContent = 'Uploading';
  btn.textContent = 'Cancel Transfer';
  gsap.to(glow, { opacity: 1, duration: 0.25 });

  shimmerTween = gsap.fromTo(
    shimmer,
    { xPercent: -100 },
    { xPercent: 180, duration: SHIMMER_DURATION, ease: 'none', repeat: -1 },
  );

  // Three-segment pacing mimics handshake, steady throughput and final chunk commit.
  uploadTl = gsap.timeline({
    onUpdate() {
      render(progress.value, progress.rate);
    },
    onComplete() {
      if (shimmerTween) shimmerTween.kill();
      card.classList.remove('is-running');
      card.classList.add('is-done');
      pill.textContent = 'Uploaded';
      speedEl.textContent = 'Checksum verified · 0 retries';
      btn.textContent = 'Upload Again';
      gsap.to(glow, { opacity: 0, duration: 0.35 });
      gsap.fromTo(pctEl, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'back.out(2)' });
    },
  });

  uploadTl
    .to(progress, { value: 0.36, rate: 138, duration: UPLOAD_DURATION * 0.34, ease: 'power1.out' })
    .to(progress, { value: 0.72, rate: 112, duration: UPLOAD_DURATION * 0.36, ease: 'none' })
    .to(progress, { value: 1, rate: 164, duration: UPLOAD_DURATION * 0.3, ease: 'power2.out' });
}

btn.addEventListener('click', () => {
  if (card.classList.contains('is-running')) resetUpload();
  else startUpload();
});

window.addEventListener('resize', () => render(progress.value, progress.rate));
