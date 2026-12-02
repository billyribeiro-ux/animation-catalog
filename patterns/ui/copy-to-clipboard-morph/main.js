/**
 * Copy to Clipboard Morph.
 * Clicking the copy control morphs the clipboard icon into a stroke-drawn checkmark, rolls
 * the label stack vertically to "Copied", sweeps a confirmation bar across the snippet, and
 * reveals a confirmation pill before gracefully resetting.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 0.85; // seconds for icon morph and label roll
const SWEEP_DURATION = 1.65; // seconds for the emerald confirmation bar sweep
const RESET_AFTER = 3.8; // seconds before morphing cleanly back to idle
// ---------------------------------------------------------------------------------------------

const copyBtn = document.querySelector('[data-copy-btn]');
const snippetBar = document.querySelector('[data-bar]');
const clipIcon = document.querySelector('[data-clip-icon]');
const checkIcon = document.querySelector('[data-check-icon]');
const checkPath = document.querySelector('[data-check-path]');
const labelStack = document.querySelector('[data-label-stack]');
const progressLine = document.querySelector('[data-progress]');
const confirmPill = document.querySelector('[data-confirm-pill]');
const cmdEl = document.querySelector('[data-cmd]');

const checkLength = checkPath.getTotalLength();
checkPath.setAttribute('stroke-dasharray', String(checkLength));
checkPath.setAttribute('stroke-dashoffset', String(checkLength));

gsap.set(checkIcon, { scale: 0.6, opacity: 0 });
gsap.set(confirmPill, { y: 10, scale: 0.94, autoAlpha: 0 });

let activeTimeline = null;

function runCopyMorph() {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cmdEl.textContent.replace(/^\$\s*/, '')).catch(() => {});
  }

  if (activeTimeline) activeTimeline.kill();

  const checkState = { offset: checkLength };
  checkPath.setAttribute('stroke-dashoffset', String(checkLength));

  const tl = gsap.timeline();

  // Phase 1: clipboard exits, pill shifts to emerald, label rolls, checkmark draws.
  tl.to(
    clipIcon,
    { scale: 0.35, rotation: -28, opacity: 0, duration: MORPH_DURATION * 0.55, ease: 'power2.in' },
    0
  )
    .to(
      copyBtn,
      {
        backgroundColor: '#0e2d22',
        borderColor: 'rgba(52, 211, 153, 0.55)',
        duration: MORPH_DURATION * 0.7,
        ease: 'power2.out',
      },
      0.05
    )
    .to(
      snippetBar,
      { borderColor: 'rgba(52, 211, 153, 0.45)', duration: MORPH_DURATION * 0.7, ease: 'power2.out' },
      0.05
    )
    .to(
      labelStack,
      { yPercent: -50, duration: MORPH_DURATION, ease: 'power3.inOut' },
      0.12
    )
    .to(
      checkIcon,
      { scale: 1, opacity: 1, duration: MORPH_DURATION * 0.6, ease: 'back.out(2.2)' },
      0.28
    )
    .to(
      checkState,
      {
        offset: 0,
        duration: MORPH_DURATION * 0.95,
        ease: 'power2.out',
        onUpdate() {
          checkPath.setAttribute('stroke-dashoffset', checkState.offset.toFixed(2));
        },
      },
      0.32
    )
    // Phase 2: confirmation pill rises and bottom sweep bar travels cleanly across.
    .to(
      confirmPill,
      { y: 0, scale: 1, autoAlpha: 1, duration: 0.75, ease: 'back.out(1.8)' },
      0.52
    )
    .fromTo(
      progressLine,
      { scaleX: 0 },
      { scaleX: 1, duration: SWEEP_DURATION, ease: 'power2.inOut' },
      0.08
    );

  // Graceful reset after confirmation settles.
  tl.to(
    confirmPill,
    { y: 6, autoAlpha: 0, duration: 0.35, ease: 'power2.in' },
    RESET_AFTER
  )
    .to(
      progressLine,
      { scaleX: 0, duration: 0.35, ease: 'power2.in' },
      RESET_AFTER
    )
    .to(
      checkIcon,
      { scale: 0.5, opacity: 0, duration: 0.25, ease: 'power2.in' },
      RESET_AFTER
    )
    .to(
      labelStack,
      { yPercent: 0, duration: 0.4, ease: 'power2.inOut' },
      RESET_AFTER + 0.05
    )
    .to(
      copyBtn,
      { backgroundColor: '#1d2332', borderColor: 'rgba(255, 255, 255, 0.14)', duration: 0.4 },
      RESET_AFTER + 0.05
    )
    .to(
      snippetBar,
      { borderColor: 'rgba(255, 255, 255, 0.09)', duration: 0.4 },
      RESET_AFTER + 0.05
    )
    .to(
      clipIcon,
      { scale: 1, rotation: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.7)' },
      RESET_AFTER + 0.12
    );

  activeTimeline = tl;
}

copyBtn.addEventListener('click', runCopyMorph);
