/**
 * Newsletter submit morph: submitting the email bar collapses the form into a centered loading
 * capsule with a spinning arc, then morphs outward across the full bar width into an emerald
 * success banner with a drawn checkmark and confirmation ring.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE_DURATION = 0.42; // seconds for the form bar to collapse into the loading pill
const LOADING_HOLD = 0.65; // seconds the morphing capsule spins before expanding to success
const EXPAND_DURATION = 0.68; // seconds for the capsule to expand into the full success banner
const CHECK_DRAW_DURATION = 0.55; // seconds for the confirmation checkmark to trace
const BASE_COUNT = 18402; // initial subscriber readout
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const form = document.querySelector('[data-form]');
const emailInput = document.querySelector('[data-email]');
const submitBtn = document.querySelector('[data-submit-btn]');
const pill = document.querySelector('[data-pill]');
const ring = document.querySelector('[data-ring]');
const spinner = document.querySelector('[data-spinner]');
const checkWrap = document.querySelector('[data-check-wrap]');
const checkPath = document.querySelector('[data-check-path]');
const pillText = document.querySelector('[data-pill-text]');
const pillSub = document.querySelector('[data-pill-sub]');
const resetBtn = document.querySelector('[data-reset]');
const countEl = document.querySelector('[data-count]');
const deliveryEl = document.querySelector('[data-delivery]');

let tl = null;
let spinTween = null;

function runMorph(event) {
  if (event) event.preventDefault();
  if (tl) tl.kill();
  if (spinTween) spinTween.kill();

  const fullWidth = stage.clientWidth || 480;
  const email = (emailInput.value || 'elena@studio-nord.co').trim();
  pillSub.textContent = email;

  gsap.set(pill, {
    autoAlpha: 0,
    width: 184,
    backgroundColor: '#e86a33',
    pointerEvents: 'none',
  });
  gsap.set(spinner, { display: 'block', rotation: 0, opacity: 1 });
  gsap.set(checkWrap, { display: 'none', scale: 0.7 });
  gsap.set(checkPath, { drawSVG: '0%' });
  gsap.set(pillSub, { display: 'none', opacity: 0 });
  gsap.set(resetBtn, { display: 'none', opacity: 0 });
  gsap.set(ring, { opacity: 0, scale: 0.96 });
  pillText.textContent = 'Confirming…';

  spinTween = gsap.to(spinner, {
    rotation: 360,
    duration: 0.75,
    repeat: -1,
    ease: 'none',
  });

  tl = gsap.timeline();

  // Beat 1: form collapses smoothly and morphs into the centered loading pill.
  tl.to(
    form,
    {
      scaleX: 0.42,
      autoAlpha: 0,
      duration: COLLAPSE_DURATION,
      ease: 'power3.inOut',
    },
    0
  )
    .to(
      pill,
      {
        autoAlpha: 1,
        width: 196,
        backgroundColor: '#1f5e4b',
        duration: COLLAPSE_DURATION + 0.12,
        ease: 'power2.out',
      },
      0.16
    );

  // Beat 2: morphing pill expands into the full emerald success banner and draws the check.
  const expandAt = COLLAPSE_DURATION + LOADING_HOLD;
  tl.call(
    () => {
      if (spinTween) spinTween.kill();
      spinner.style.display = 'none';
      checkWrap.style.display = 'block';
      pillSub.style.display = 'inline';
      resetBtn.style.display = 'inline-block';
      pillText.textContent = 'Subscribed';
      countEl.textContent = (BASE_COUNT + 1).toLocaleString('en-US');
      deliveryEl.textContent = 'Issue #48 confirmed ✓';
    },
    null,
    expandAt
  )
    .to(
      pill,
      {
        width: fullWidth,
        backgroundColor: '#12805c',
        pointerEvents: 'auto',
        duration: EXPAND_DURATION,
        ease: 'power3.inOut',
      },
      expandAt
    )
    .to(
      checkWrap,
      {
        scale: 1,
        duration: 0.42,
        ease: 'back.out(2)',
      },
      expandAt + 0.14
    )
    .to(
      checkPath,
      {
        drawSVG: '0% 100%',
        duration: CHECK_DRAW_DURATION,
        ease: 'power2.out',
      },
      expandAt + 0.16
    )
    .to(
      [pillSub, resetBtn],
      {
        opacity: 1,
        duration: 0.42,
        stagger: 0.1,
        ease: 'power2.out',
      },
      expandAt + 0.28
    )
    .fromTo(
      ring,
      { opacity: 0.85, scale: 0.99 },
      { opacity: 0, scale: 1.04, duration: 0.75, ease: 'power2.out' },
      expandAt + 0.2
    );
}

function resetForm() {
  if (tl) tl.kill();
  if (spinTween) spinTween.kill();
  countEl.textContent = BASE_COUNT.toLocaleString('en-US');
  deliveryEl.textContent = 'Next drop: Sunday 09:00';

  gsap
    .timeline()
    .to(pill, { autoAlpha: 0, scale: 0.94, duration: 0.3, ease: 'power2.in' }, 0)
    .fromTo(
      form,
      { scaleX: 0.6, autoAlpha: 0 },
      { scaleX: 1, autoAlpha: 1, duration: 0.45, ease: 'power3.out' },
      0.16
    );
}

form.addEventListener('submit', runMorph);
submitBtn.addEventListener('click', (event) => {
  event.preventDefault();
  runMorph();
});
resetBtn.addEventListener('click', resetForm);
