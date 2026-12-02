/**
 * Expanding bubble tooltip: hovering an anchor point blooms a tooltip bubble radially out of
 * the dot using an animated circular clip-path paired with scale growth and staggered copy.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.95; // seconds for the bubble to bloom from the origin point
const COLLAPSE_DURATION = 0.42; // seconds to contract cleanly back into the dot
const START_RADIUS = 11; // initial circular clip radius matching the pin dot (px)
const END_RADIUS = 350; // expanded circular clip radius covering the full bubble (px)
const CONTENT_DELAY = 0.88; // seconds into the bloom before inner copy rises into view
// ---------------------------------------------------------------------------------------------

const hotspots = [...document.querySelectorAll('[data-hotspot], [data-hotspot-extra]')];

hotspots.forEach((spot) => {
  const bubble = spot.querySelector('[data-bubble]');
  const content = spot.querySelector('[data-bubble-content]');
  const halo = spot.querySelector('[data-halo]');
  const origin = spot.querySelector('[data-origin]');
  const alignRight = spot.dataset.pin === 'right';
  const anchor = alignRight ? 'calc(100% - 24px) calc(100% - 24px)' : '24px calc(100% - 24px)';

  const state = { radius: 0 };
  let activeTween = null;

  function applyClip() {
    bubble.style.clipPath = `circle(${state.radius.toFixed(1)}px at ${anchor})`;
  }

  function expand() {
    if (activeTween) activeTween.kill();
    spot.style.zIndex = '20';

    activeTween = gsap.timeline();
    activeTween
      .to(
        halo,
        { scale: 2.35, opacity: 0, duration: 0.65, ease: 'power2.out' },
        0
      )
      .to(
        origin,
        { scale: 0.72, duration: 0.35, ease: 'power2.out' },
        0
      )
      .fromTo(
        bubble,
        { opacity: 0.92, scale: 0.58 },
        { opacity: 1, scale: 1, duration: EXPAND_DURATION, ease: 'power2.inOut' },
        0
      )
      .fromTo(
        state,
        { radius: START_RADIUS },
        {
          radius: END_RADIUS,
          duration: EXPAND_DURATION,
          ease: 'power2.inOut',
          onUpdate: applyClip,
        },
        0
      )
      .fromTo(
        content,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: EXPAND_DURATION - CONTENT_DELAY, ease: 'power3.out' },
        CONTENT_DELAY
      );
  }

  function collapse() {
    if (activeTween) activeTween.kill();
    activeTween = gsap.timeline({
      onComplete: () => {
        spot.style.zIndex = '5';
        gsap.set(bubble, { opacity: 0 });
      },
    });
    activeTween
      .to(content, { opacity: 0, y: 8, duration: 0.16, ease: 'power2.in' }, 0)
      .to(
        state,
        {
          radius: 0,
          duration: COLLAPSE_DURATION,
          ease: 'power3.in',
          onUpdate: applyClip,
        },
        0.04
      )
      .to(bubble, { scale: 0.72, duration: COLLAPSE_DURATION, ease: 'power3.in' }, 0.04)
      .to(origin, { scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.18)
      .fromTo(halo, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'power2.out' }, 0.2);
  }

  spot.addEventListener('pointerenter', expand);
  spot.addEventListener('pointerleave', collapse);
});
