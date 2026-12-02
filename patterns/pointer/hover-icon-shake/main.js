/**
 * Hover icon shake: hovering a control card rings its SVG icon with a damped pendulum swing
 * anchored at the crown, delayed clapper follow-through, and alternating acoustic wave flares
 * that repeat cleanly while the pointer stays inside.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEAK_ANGLE = 26; // maximum swing angle in degrees on the first beat
const BEAT_DURATION = 0.21; // seconds per half-swing
const REPEAT_DELAY = 0.08; // seconds of quiet between repeating rings
const CLAPPER_SHIFT = 12; // px horizontal lag of the inner clapper
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-shake-card]').forEach((card) => {
  const body = card.querySelector('[data-shake-body]');
  const clapper = card.querySelector('[data-clapper]');
  const wavesL = [...card.querySelectorAll('[data-waves-left] .wave')];
  const wavesR = [...card.querySelectorAll('[data-waves-right] .wave')];
  const glow = card.querySelector('[data-glow]');
  const status = card.querySelector('[data-status]');
  const idleLabel = status.textContent;

  const moveGlowX = gsap.quickTo(glow, 'x', { duration: 0.45, ease: 'power3.out' });
  const moveGlowY = gsap.quickTo(glow, 'y', { duration: 0.45, ease: 'power3.out' });

  gsap.set(body, { svgOrigin: '44 16' });

  const angles = [
    PEAK_ANGLE,
    -PEAK_ANGLE * 0.92,
    PEAK_ANGLE * 0.82,
    -PEAK_ANGLE * 0.7,
    PEAK_ANGLE * 0.5,
    -PEAK_ANGLE * 0.3,
    0,
  ];

  const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: REPEAT_DELAY });

  angles.forEach((angle, i) => {
    const t = i * BEAT_DURATION;
    tl.to(body, { rotation: angle, duration: BEAT_DURATION, ease: 'sine.inOut' }, t);
    tl.to(
      clapper,
      { x: -(angle / PEAK_ANGLE) * CLAPPER_SHIFT, duration: BEAT_DURATION, ease: 'sine.inOut' },
      t + 0.03
    );
    if (angle > 6) {
      tl.fromTo(
        wavesL,
        { opacity: 0, x: 4, scale: 0.88, transformOrigin: '100% 50%' },
        { opacity: 1, x: -3, scale: 1.04, duration: BEAT_DURATION * 0.9, stagger: 0.04, ease: 'power2.out' },
        t
      ).to(wavesL, { opacity: 0, x: -7, duration: BEAT_DURATION * 1.1, ease: 'power1.in' }, t + BEAT_DURATION * 0.9);
    } else if (angle < -6) {
      tl.fromTo(
        wavesR,
        { opacity: 0, x: -4, scale: 0.88, transformOrigin: '0% 50%' },
        { opacity: 1, x: 3, scale: 1.04, duration: BEAT_DURATION * 0.9, stagger: 0.04, ease: 'power2.out' },
        t
      ).to(wavesR, { opacity: 0, x: 7, duration: BEAT_DURATION * 1.1, ease: 'power1.in' }, t + BEAT_DURATION * 0.9);
    }
  });

  card.addEventListener('pointerenter', () => {
    card.classList.add('is-ringing');
    status.textContent = 'Ringing';
    tl.restart();
  });

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    moveGlowX(nx * 90);
    moveGlowY(ny * 70);
  });

  card.addEventListener('pointerleave', () => {
    card.classList.remove('is-ringing');
    status.textContent = idleLabel;
    tl.pause();
    gsap.to(body, { rotation: 0, duration: 0.4, ease: 'elastic.out(1, 0.5)' });
    gsap.to(clapper, { x: 0, duration: 0.35, ease: 'power2.out' });
    gsap.to([...wavesL, ...wavesR], { opacity: 0, duration: 0.2 });
    moveGlowX(0);
    moveGlowY(0);
  });
});
