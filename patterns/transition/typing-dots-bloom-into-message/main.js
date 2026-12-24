/**
 * Typing dots bloom into a received message bubble.
 *
 * Three typing dots bounce inside a compact mint pill, stretch horizontally as the pill
 * elongates, then dissolve as the pill blooms into the full message bubble while the
 * graphite lines fade up inside and the sender's avatar tilts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TYPING_HOLD = 1.05; // seconds the three typing dots bounce before stretching
const STRETCH_DURATION = 0.75; // seconds for dots and pill to stretch into the wide bar
const BLOOM_DURATION = 0.85; // seconds for the stretched pill to bloom into the full bubble
const AVATAR_TILT_DEG = -13; // peak tilt angle of the sender avatar during the bloom
const SETTLED_HOLD = 2.4; // seconds the finished message holds before looping
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const bubble = document.querySelector('[data-bubble]');
const dots = [...document.querySelectorAll('[data-dot]')];
const dotsWrap = document.querySelector('[data-dots]');
const lines = [...document.querySelectorAll('[data-line]')];
const avatar = document.querySelector('[data-avatar]');
const meta = document.querySelector('[data-meta]');
const statusLine = document.querySelector('[data-status-line]');

const PILL_W = 112;
const PILL_H = 58;
const STRETCH_W = 448;
const STRETCH_H = 78;
const FULL_W = 556;
const FULL_H = 132;

function setFinalStatic() {
  gsap.set(bubble, {
    width: FULL_W,
    height: FULL_H,
    borderRadius: '22px 22px 22px 6px',
  });
  gsap.set(dotsWrap, { opacity: 0 });
  gsap.set(lines, { opacity: 1, y: 0 });
  gsap.set(meta, { opacity: 1, y: 0 });
  gsap.set(avatar, { rotation: -4, scale: 1 });
  statusLine.textContent = 'Active now';
}

function buildTimeline() {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.4 });

  // Reset to initial typing state
  tl.set(bubble, {
    width: PILL_W,
    height: PILL_H,
    borderRadius: '29px 29px 29px 29px',
  }, 0);
  tl.set(dotsWrap, { opacity: 1, x: 0 }, 0);
  tl.set(dots, { width: 12, scaleY: 1, y: 0, opacity: 1 }, 0);
  tl.set(lines, { opacity: 0, y: 16 }, 0);
  tl.set(meta, { opacity: 0, y: 8 }, 0);
  tl.set(avatar, { rotation: 0, scale: 1 }, 0);
  tl.call(() => {
    statusLine.textContent = 'Typing a reply…';
  }, null, 0);

  // Stage 1: Typing dots bounce cleanly inside the compact mint pill (0.0s -> 1.05s)
  dots.forEach((dot, i) => {
    tl.to(
      dot,
      {
        keyframes: [
          { y: -7, duration: 0.22, ease: 'power2.out' },
          { y: 0, duration: 0.24, ease: 'power2.in' },
          { y: -6, duration: 0.22, ease: 'power2.out' },
          { y: 0, duration: 0.22, ease: 'power2.in' },
        ],
      },
      0.06 + i * 0.1
    );
  });

  // Stage 2: Dots stretch into sleek strokes while the pill elongates & first words emerge (1.05s -> 1.95s)
  const tStretch = TYPING_HOLD;

  tl.to(
    dots,
    {
      width: 46,
      scaleY: 0.42,
      opacity: 0.28,
      duration: STRETCH_DURATION * 0.55,
      stagger: 0.04,
      ease: 'power2.inOut',
    },
    tStretch
  );

  tl.to(
    dotsWrap,
    {
      x: 24,
      opacity: 0,
      duration: STRETCH_DURATION * 0.45,
      ease: 'power2.in',
    },
    tStretch + STRETCH_DURATION * 0.4
  );

  tl.to(
    bubble,
    {
      width: STRETCH_W,
      height: STRETCH_H,
      borderRadius: '26px 26px 26px 12px',
      duration: STRETCH_DURATION,
      ease: 'power3.inOut',
    },
    tStretch
  );

  // Avatar tilts expressively as the pill stretches
  tl.to(
    avatar,
    {
      rotation: AVATAR_TILT_DEG,
      scale: 1.07,
      duration: STRETCH_DURATION * 0.85,
      ease: 'power2.out',
    },
    tStretch + 0.1
  );

  // First line of text fades up inside the stretching pill
  tl.to(
    lines[0],
    {
      opacity: 1,
      y: 0,
      duration: 0.5,
      ease: 'power2.out',
    },
    tStretch + 0.36
  );

  // Stage 3: Pill blooms into the complete message bubble (1.85s -> 2.75s)
  const tBloom = tStretch + STRETCH_DURATION + 0.08;

  tl.to(
    bubble,
    {
      width: FULL_W,
      height: FULL_H,
      borderRadius: '22px 22px 22px 6px',
      duration: BLOOM_DURATION,
      ease: 'power3.out',
    },
    tBloom
  );

  tl.to(
    lines.slice(1),
    {
      opacity: 1,
      y: 0,
      duration: 0.48,
      stagger: 0.12,
      ease: 'power2.out',
    },
    tBloom + 0.16
  );

  tl.to(
    meta,
    {
      opacity: 1,
      y: 0,
      duration: 0.36,
      ease: 'power2.out',
    },
    tBloom + 0.42
  );

  tl.call(() => {
    statusLine.textContent = 'Active now';
  }, null, tBloom + 0.35);

  // Avatar settles from peak tilt into a poised subtle lean
  tl.to(
    avatar,
    {
      rotation: -4,
      scale: 1,
      duration: 0.65,
      ease: 'power2.out',
    },
    tBloom + 0.25
  );

  // Hold settled message before cleanly fading out to loop
  const tReset = tBloom + BLOOM_DURATION + SETTLED_HOLD;
  tl.to(
    [bubble, meta],
    {
      opacity: 0,
      duration: 0.35,
      ease: 'power1.in',
    },
    tReset
  );
  tl.set([bubble, meta], { opacity: 1 }, tReset + 0.38);

  return tl;
}

document.fonts.ready.then(() => {
  if (reduced) {
    setFinalStatic();
    return;
  }
  buildTimeline();
});
