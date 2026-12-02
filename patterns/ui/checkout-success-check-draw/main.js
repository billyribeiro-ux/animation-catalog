/**
 * Checkout success checkmark drawn with GSAP DrawSVGPlugin.
 *
 * Clicking Pay crossfades out the summary, sweeps the circular seal stroke, draws the
 * precision checkmark, fires radial burst ticks, and reveals the settled receipt details.
 */
import gsap from 'gsap';
import DrawSVGPlugin from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const RING_DURATION = 0.92; // seconds for the outer confirmation ring to draw
const CHECK_DURATION = 0.78; // seconds for the inner checkmark stroke to draw
const SPARK_DURATION = 0.62; // seconds for the radial celebration sparks to shoot outward
const REVEAL_STAGGER = 0.11; // seconds between receipt lines fading up
// ---------------------------------------------------------------------------------------------

const checkoutView = document.querySelector('[data-checkout]');
const successView = document.querySelector('[data-success]');
const payBtn = document.querySelector('[data-pay]');
const replayBtn = document.querySelector('[data-replay]');
const statusBadge = document.querySelector('[data-status]');
const ring = document.querySelector('[data-ring]');
const fillDisc = document.querySelector('[data-fill-disc]');
const check = document.querySelector('[data-check]');
const sparks = [...document.querySelectorAll('[data-spark]')];
const glow = document.querySelector('[data-glow]');
const reveals = [...document.querySelectorAll('[data-reveal]')];

let tl = null;

function resetSuccessState() {
  gsap.set(successView, { autoAlpha: 0 });
  gsap.set(ring, { drawSVG: '0%' });
  gsap.set(check, { drawSVG: '0%' });
  gsap.set(sparks, { drawSVG: '0% 0%', opacity: 1 });
  gsap.set(fillDisc, { scale: 0.6, opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(glow, { scale: 0.6, opacity: 0 });
  gsap.set(reveals, { y: 16, autoAlpha: 0 });
}

resetSuccessState();

function playSuccess() {
  if (tl) tl.kill();
  resetSuccessState();

  statusBadge.textContent = 'AUTHORIZING · #KS-90482';

  tl = gsap.timeline();

  tl.to(checkoutView, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0)
    .set(successView, { autoAlpha: 1 }, 0.22)
    .to(ring, { drawSVG: '100%', duration: RING_DURATION, ease: 'power2.inOut' }, 0.24)
    .to(fillDisc, { scale: 1, opacity: 1, duration: 0.52, ease: 'back.out(1.6)' }, 0.82)
    .to(glow, { scale: 1.05, opacity: 1, duration: 0.68, ease: 'power2.out' }, 0.82)
    .to(check, { drawSVG: '100%', duration: CHECK_DURATION, ease: 'power2.out' }, 0.78)
    .to(sparks, { drawSVG: '0% 100%', duration: SPARK_DURATION * 0.48, ease: 'power2.out' }, 1.15)
    .to(sparks, { drawSVG: '100% 100%', opacity: 0.35, duration: SPARK_DURATION * 0.52, ease: 'power2.in' }, 1.45)
    .call(() => {
      statusBadge.textContent = 'SETTLED · #KS-90482';
    }, null, 1.25)
    .to(reveals, { y: 0, autoAlpha: 1, duration: 0.48, stagger: REVEAL_STAGGER, ease: 'power3.out' }, 1.22);
}

function resetToCheckout() {
  if (tl) tl.kill();
  statusBadge.textContent = 'CHECKOUT · #KS-90482';
  gsap.to(successView, {
    autoAlpha: 0,
    duration: 0.28,
    onComplete() {
      resetSuccessState();
      gsap.fromTo(checkoutView, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out' });
    },
  });
}

payBtn.addEventListener('click', playSuccess);
replayBtn.addEventListener('click', resetToCheckout);
