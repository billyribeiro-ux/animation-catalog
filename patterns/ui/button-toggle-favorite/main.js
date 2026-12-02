/**
 * Button toggle favorite.
 *
 * Clicking the favorite pill squashes the heart icon in anticipation, pops a filled heart with
 * an elastic overshoot, emits a concentric shockwave ring and radial spark burst, rolls the
 * label and counter vertically inside clipped slots, and tints the pill to a warm blush state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPARK_COUNT = 10; // radial burst particles around the heart
const BURST_RADIUS = 44; // pixels the sparks travel outward
const BURST_DURATION = 1.15; // seconds for the ring and sparks to radiate and fade
const POP_EASE = 'elastic.out(1.05, 0.44)'; // elastic overshoot on the filled heart
const ROLL_DURATION = 0.65; // seconds for the label and counter slots to roll
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-trigger]');
const heartFill = document.querySelector('[data-heart-fill]');
const heartOutline = document.querySelector('[data-heart-outline]');
const ring = document.querySelector('[data-ring]');
const sparksHost = document.querySelector('[data-sparks]');
const labelStack = document.querySelector('[data-label-stack]');
const countStack = document.querySelector('[data-count-stack]');
const ribbon = document.querySelector('[data-ribbon]');

const SPARK_COLORS = ['#e5384f', '#f2a93b', '#ff6b7b', '#f2a93b', '#c8253c'];

const sparks = Array.from({ length: SPARK_COUNT }, (_, index) => {
  const dot = document.createElement('span');
  dot.className = 'spark';
  dot.style.background = SPARK_COLORS[index % SPARK_COLORS.length];
  sparksHost.appendChild(dot);
  return dot;
});

gsap.set(heartFill, { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' });
gsap.set(heartOutline, { scale: 1, transformOrigin: '50% 50%' });
gsap.set(ring, { scale: 0.35, autoAlpha: 0 });
gsap.set(sparks, { x: 0, y: 0, scale: 0, autoAlpha: 0 });
gsap.set(ribbon, { autoAlpha: 0, y: -10 });

let favorited = false;
let activeTl = null;

function setFavorite(nextState) {
  favorited = nextState;
  button.setAttribute('aria-pressed', String(favorited));
  if (activeTl) activeTl.kill();

  const tl = gsap.timeline();
  activeTl = tl;

  if (favorited) {
    tl.to(button, { scale: 0.96, duration: 0.16, ease: 'power2.in' }, 0);
    tl.to(heartOutline, { scale: 0.72, duration: 0.16, ease: 'power2.in' }, 0);

    tl.to(
      button,
      {
        scale: 1,
        backgroundColor: '#fff1f3',
        borderColor: 'rgba(229, 56, 79, 0.45)',
        boxShadow: '0 14px 34px rgba(229, 56, 79, 0.2)',
        duration: 0.9,
        ease: 'power3.out',
      },
      0.16,
    );

    tl.to(heartOutline, { autoAlpha: 0, duration: 0.18 }, 0.16);
    tl.fromTo(
      heartFill,
      { scale: 0.2, autoAlpha: 1 },
      { scale: 1, duration: 1.05, ease: POP_EASE },
      0.16,
    );

    tl.fromTo(
      ring,
      { scale: 0.35, autoAlpha: 0.95 },
      { scale: 2.35, autoAlpha: 0, duration: BURST_DURATION, ease: 'power2.out' },
      0.18,
    );

    sparks.forEach((spark, index) => {
      const angle = (index / SPARK_COUNT) * Math.PI * 2 - Math.PI / 2;
      const dist = BURST_RADIUS * (index % 2 === 0 ? 1 : 0.74);
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist;
      tl.fromTo(
        spark,
        { x: 0, y: 0, scale: 1.15, autoAlpha: 1 },
        {
          x: tx,
          y: ty,
          scale: 0.15,
          autoAlpha: 0,
          duration: BURST_DURATION,
          ease: 'power2.out',
        },
        0.18 + (index % 3) * 0.03,
      );
    });

    tl.to(labelStack, { yPercent: -50, duration: ROLL_DURATION, ease: 'power3.inOut' }, 0.55);
    tl.to(countStack, { yPercent: -50, duration: ROLL_DURATION, ease: 'power3.inOut' }, 0.65);
    tl.to(ribbon, { autoAlpha: 1, y: 0, duration: 0.65, ease: 'power3.out' }, 0.72);
  } else {
    tl.to(heartFill, { scale: 0, autoAlpha: 0, duration: 0.32, ease: 'power2.in' }, 0);
    tl.to(heartOutline, { autoAlpha: 1, scale: 1, duration: 0.42, ease: 'back.out(2)' }, 0.12);
    tl.to(
      button,
      {
        backgroundColor: '#ffffff',
        borderColor: 'rgba(31, 25, 22, 0.16)',
        boxShadow: '0 10px 28px rgba(31, 25, 22, 0.08)',
        duration: 0.45,
        ease: 'power2.out',
      },
      0,
    );
    tl.to([labelStack, countStack], { yPercent: 0, duration: 0.45, ease: 'power3.inOut' }, 0.08);
    tl.to(ribbon, { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' }, 0);
  }
}

button.addEventListener('click', () => setFavorite(!favorited));
