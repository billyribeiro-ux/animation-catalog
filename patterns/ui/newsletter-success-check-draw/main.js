/**
 * Newsletter success check draw: submitting the newsletter card transitions out the form and
 * stages a circular SVG confirmation seal whose perimeter draws via DrawSVGPlugin before a bold
 * checkmark strokes across the center with subtle radial burst ticks and confirmation copy.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const FORM_EXIT_DURATION = 0.42; // seconds for the form fields to clear out
const RING_DRAW_DURATION = 0.85; // seconds for the outer seal ring to draw around 360 degrees
const CHECK_DRAW_DURATION = 0.72; // seconds for the checkmark path to trace cleanly
const SPARK_DURATION = 0.65; // seconds for the radial celebration ticks to burst and fade
const COPY_STAGGER = 0.11; // seconds between confirmation headline, receipt, and reset control
// ---------------------------------------------------------------------------------------------

const formView = document.querySelector('[data-form-view]');
const successView = document.querySelector('[data-success-view]');
const emailInput = document.querySelector('[data-email-input]');
const subscribeBtn = document.querySelector('[data-subscribe-btn]');
const resetBtn = document.querySelector('[data-reset-btn]');
const confirmedEmail = document.querySelector('[data-confirmed-email]');
const freqPills = [...document.querySelectorAll('[data-freq]')];

const innerDisk = document.querySelector('[data-inner-disk]');
const ringStroke = document.querySelector('[data-ring-stroke]');
const checkStroke = document.querySelector('[data-check-stroke]');
const sparks = [...document.querySelectorAll('[data-spark]')];
const successItems = [...document.querySelectorAll('[data-success-item]')];

let tl = null;

freqPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    freqPills.forEach((item) => item.classList.remove('active'));
    pill.classList.add('active');
  });
});

function playSuccessDraw(event) {
  if (event) event.preventDefault();
  if (tl) tl.kill();

  confirmedEmail.textContent = (emailInput.value || 'maren@atelier-k.dk').trim();

  gsap.set(innerDisk, { scale: 0.4, opacity: 0, transformOrigin: '66px 66px' });
  gsap.set(ringStroke, { drawSVG: '0%' });
  gsap.set(checkStroke, { drawSVG: '0%' });
  gsap.set(sparks, { drawSVG: '0% 0%', opacity: 0 });
  gsap.set(successItems, { opacity: 0, y: 14 });
  gsap.set(successView, { autoAlpha: 1, pointerEvents: 'auto' });

  tl = gsap.timeline();

  // Beat 1: form smoothly exits while the outer confirmation ring traces around the seal.
  tl.to(
    formView,
    {
      autoAlpha: 0,
      y: 18,
      duration: FORM_EXIT_DURATION,
      ease: 'power2.in',
    },
    0
  )
    .to(
      ringStroke,
      {
        drawSVG: '0% 100%',
        duration: RING_DRAW_DURATION,
        ease: 'power2.inOut',
      },
      0.24
    )
    .to(
      innerDisk,
      {
        scale: 1,
        opacity: 1,
        duration: 0.58,
        ease: 'back.out(1.6)',
      },
      0.58
    );

  // Beat 2: bold checkmark draws across the seal, radial burst ticks fire, and receipt copy arrives.
  const checkAt = 0.24 + RING_DRAW_DURATION * 0.72;
  tl.to(
    checkStroke,
    {
      drawSVG: '0% 100%',
      duration: CHECK_DRAW_DURATION,
      ease: 'power3.out',
    },
    checkAt
  )
    .fromTo(
      sparks,
      { drawSVG: '0% 35%', opacity: 0.95 },
      {
        drawSVG: '100% 100%',
        opacity: 0,
        duration: SPARK_DURATION,
        stagger: 0.02,
        ease: 'power2.out',
      },
      checkAt + 0.18
    )
    .to(
      successItems,
      {
        opacity: 1,
        y: 0,
        duration: 0.48,
        stagger: COPY_STAGGER,
        ease: 'power2.out',
      },
      checkAt + 0.22
    );
}

function resetView() {
  if (tl) tl.kill();
  gsap
    .timeline()
    .to(successView, { autoAlpha: 0, pointerEvents: 'none', duration: 0.32, ease: 'power2.in' }, 0)
    .fromTo(
      formView,
      { autoAlpha: 0, y: -12 },
      { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' },
      0.16
    );
}

formView.addEventListener('submit', playSuccessDraw);
subscribeBtn.addEventListener('click', (event) => {
  event.preventDefault();
  playSuccessDraw();
});
resetBtn.addEventListener('click', resetView);
