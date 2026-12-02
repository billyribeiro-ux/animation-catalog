/**
 * Toggle sliding between icon and text.
 *
 * A clipped capsule houses a two-face inner track: an icon face and an active text face.
 * Clicking slides the track by -50% horizontally while counter-rotating the departing icon and
 * tracking in the arriving label so both states are visibly legible mid-transition.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for the horizontal slide between icon and text
const EASE = 'power2.inOut'; // smooth curve keeping both faces visible through mid-flight
const ICON_TILT = -22; // degrees the icon tilts as it exits the clipped pill
// ---------------------------------------------------------------------------------------------

const primary = document.querySelector('[data-toggle]');
const chip = document.querySelector('[data-chip]');
const dot = document.querySelector('[data-dot]');
const statusEl = document.querySelector('[data-status]');

document.querySelectorAll('[data-slide-control]').forEach((button) => {
  const track = button.querySelector('[data-track]');
  const icon = button.querySelector('[data-icon]');
  const word = button.querySelector('[data-word]');
  let active = false;

  button.addEventListener('click', () => {
    active = !active;
    button.setAttribute('aria-pressed', String(active));

    const tl = gsap.timeline();
    tl.to(
      track,
      {
        xPercent: active ? -50 : 0,
        duration: DURATION,
        ease: EASE,
      },
      0,
    );

    if (icon) {
      tl.to(
        icon,
        {
          rotation: active ? ICON_TILT : 0,
          scale: active ? 0.82 : 1,
          duration: DURATION * 0.75,
          ease: EASE,
        },
        0,
      );
    }

    if (word) {
      tl.fromTo(
        word,
        { letterSpacing: active ? '0.26em' : '0.08em' },
        { letterSpacing: active ? '0.08em' : '0.2em', duration: DURATION * 0.9, ease: 'power2.out' },
        0.15,
      );
    }

    tl.to(
      button,
      {
        borderColor: active ? '#2952ff' : '#cfd7e5',
        duration: DURATION * 0.7,
        ease: 'power2.out',
      },
      0,
    );

    if (button === primary) {
      gsap.to(dot, { backgroundColor: active ? '#18b86b' : '#9aa5b8', duration: DURATION * 0.6 });
      gsap.to(chip, {
        backgroundColor: active ? '#eaf0ff' : '#f1f4f9',
        borderColor: active ? '#b9ccff' : '#dce3ee',
        color: active ? '#1b3ed6' : '#4f596d',
        duration: DURATION * 0.6,
      });
      statusEl.textContent = active ? 'TEXT · FOCUS ON' : 'ICON · STANDBY';
    }
  });
});
