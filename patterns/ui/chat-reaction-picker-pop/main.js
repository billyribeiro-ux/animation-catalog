/**
 * Quick-reaction picker. Hovering a chat message springs up a floating pill above it; each
 * emoji badge lands with an overshoot stagger, then idles on a soft phase-offset float so the
 * pill never sits perfectly still while it is open. Pointer leave melts it back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PILL_TIME = 0.5; // seconds for the pill shell to spring up
const PILL_OVERSHOOT = 1.9; // back.out strength of the pill shell
const POP_TIME = 0.72; // seconds for one badge to land
const STAGGER = 0.085; // seconds between badges
const OVERSHOOT = 2.3; // back.out strength of each badge
const FLOAT_AMP = 2.2; // px of idle float per badge
const FLOAT_SPEED = 1.9; // rad/s of the idle float
// ----------------------------------------------------------------------------------------------

const row = document.querySelector('[data-msg-hero]');
const pill = row.querySelector('[data-pill]');
const badges = [...pill.querySelectorAll('[data-react]')];

gsap.set(pill, { autoAlpha: 0, scale: 0.45, y: 10, xPercent: -50, transformOrigin: '50% 100%' });
gsap.set(badges, { scale: 0, y: 12, transformOrigin: '50% 100%' });

const badgeY = badges.map((el) => gsap.quickSetter(el, 'y', 'px'));
const pillY = gsap.quickSetter(pill, 'y', 'px');
let open = false;
let intro = null;

const show = () => {
  if (open) return;
  open = true;
  intro = gsap
    .timeline({ onComplete: () => (intro = null) })
    .fromTo(
      pill,
      { autoAlpha: 0, scale: 0.45, y: 10 },
      { autoAlpha: 1, scale: 1, y: 0, duration: PILL_TIME, ease: `back.out(${PILL_OVERSHOOT})` },
      0
    )
    .fromTo(badges, { scale: 0, y: 12 }, { scale: 1, y: 0, duration: POP_TIME, ease: `back.out(${OVERSHOOT})`, stagger: STAGGER }, 0.1);
};

const hide = () => {
  if (!open) return;
  open = false;
  if (intro) {
    intro.kill();
    intro = null;
  }
  gsap.to(pill, { autoAlpha: 0, scale: 0.55, y: 8, duration: 0.2, ease: 'power2.in', overwrite: true });
  gsap.to(badges, { scale: 0, duration: 0.16, ease: 'power2.in', overwrite: true });
};

row.addEventListener('pointerenter', show);
row.addEventListener('pointerleave', hide);

// Idle life: while the pill is open and its intro has finished, badges breathe on a slow sine
// with per-badge phase offsets and the whole pill bobs a little.
gsap.ticker.add((time) => {
  if (!open || intro) return;
  badges.forEach((_, i) => badgeY[i](Math.sin(time * FLOAT_SPEED + i * 1.15) * FLOAT_AMP));
  pillY(Math.sin(time * FLOAT_SPEED * 0.7) * 1.4);
});
