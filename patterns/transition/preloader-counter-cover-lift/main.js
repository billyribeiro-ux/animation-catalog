/**
 * Preloader counter cover lift.
 * A tabular numeric counter counts from 000 to 100 alongside a progress rule; at 100 the
 * full-screen cover lifts upward to reveal the hero underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT_DURATION = 0.95; // seconds to count from 0 to 100
const LIFT_DURATION = 1.3; // seconds for the cover to lift off screen
const HOLD_DURATION = 1.6; // seconds the revealed hero holds before replaying
const EASE = 'power4.inOut';
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('[data-cover]');
const counterEl = document.querySelector('[data-counter]');
const ruleEl = document.querySelector('[data-rule]');
const heroImg = document.querySelector('[data-hero-img]');
const heroTitle = document.querySelector('[data-hero-title]');

const state = { value: 0 };

const timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });

timeline
  .set(cover, { yPercent: 0 })
  .set(ruleEl, { scaleX: 0 })
  .set(heroImg, { scale: 1.12 })
  .set(heroTitle, { y: 30, opacity: 0 })
  .set(state, {
    value: 0,
    onUpdate() {
      counterEl.textContent = '000';
    },
  })
  .to(
    state,
    {
      value: 100,
      duration: COUNT_DURATION,
      ease: 'power2.inOut',
      onUpdate() {
        counterEl.textContent = String(Math.round(state.value)).padStart(3, '0');
      },
    },
    0
  )
  .to(ruleEl, { scaleX: 1, duration: COUNT_DURATION, ease: 'power2.inOut' }, 0)
  .to(cover, { yPercent: -100, duration: LIFT_DURATION, ease: EASE }, COUNT_DURATION + 0.1)
  .to(heroImg, { scale: 1, duration: LIFT_DURATION * 0.9, ease: 'power3.out' }, COUNT_DURATION + 0.3)
  .to(heroTitle, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, COUNT_DURATION + 0.65);
