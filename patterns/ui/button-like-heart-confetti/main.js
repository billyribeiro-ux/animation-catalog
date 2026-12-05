/**
 * Like button. The heart pops with a spring scale while a tiny ring of particles fires
 * radially outward with a ripple, the pill warms to a rose tint, and the like count rolls
 * up; the filled heart then keeps a gentle heartbeat pulse. A second click un-likes and
 * settles everything back. Every post's button is wired independently.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLES = 22; // dots in the radial ring
const RING_MIN = 52; // px the innermost dots travel
const RING_VAR = 60; // extra px the outermost dots travel
const FLIGHT_MIN = 1.6; // seconds a dot stays in flight
const FLIGHT_VAR = 0.25; // extra seconds the slowest dots take
const FADE = 0.45; // seconds a dot takes to dissolve at the end of its flight
const PULSE_SCALE = 1.08; // heartbeat amplitude once liked
const PULSE_SPEED = 0.62; // seconds per heartbeat beat
// ---------------------------------------------------------------------------------------------

const ROSE = '#d23369';
const ROSE_TINT = 'rgba(210, 51, 105, 0.12)';
const ROSE_EDGE = 'rgba(210, 51, 105, 0.38)';
const MUTE = '#8d8168';

document.querySelectorAll('[data-like]').forEach((likeBtn) => {
  const heartBox = likeBtn.querySelector('.heart-box');
  const heartPath = likeBtn.querySelector('path');
  const burst = likeBtn.querySelector('[data-burst]');
  const countEl = likeBtn.querySelector('[data-count]');
  const baseCount = parseInt(countEl.textContent.replace(/,/g, ''), 10) || 0;

  let liked = false;
  let pulse = null;
  let spring = null;

  likeBtn.addEventListener('click', () => {
    liked = !liked;
    if (pulse) { pulse.kill(); pulse = null; }
    if (spring) { spring.kill(); spring = null; }
    gsap.killTweensOf(heartBox);
    swapCount((baseCount + (liked ? 1 : 0)).toLocaleString('en-US'));

    if (liked) {
      gsap.to(heartPath, { attr: { 'fill-opacity': 1 }, duration: 0.28, ease: 'power2.out' });
      gsap.to(likeBtn, {
        color: ROSE,
        backgroundColor: ROSE_TINT,
        borderColor: ROSE_EDGE,
        duration: 0.3,
      });
      spring = gsap
        .timeline()
        .fromTo(heartBox, { scale: 0.6 }, { scale: 1.34, duration: 0.2, ease: 'power2.out' })
        .to(heartBox, { scale: 1, duration: 1.05, ease: 'elastic.out(1.1, 0.45)' });
      ring();
      pulse = gsap.to(heartBox, {
        scale: PULSE_SCALE,
        duration: PULSE_SPEED,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
        delay: 1.3,
      });
    } else {
      gsap.to(heartPath, { attr: { 'fill-opacity': 0 }, duration: 0.3 });
      gsap.to(likeBtn, {
        color: MUTE,
        backgroundColor: 'rgba(210, 51, 105, 0)',
        borderColor: 'rgba(210, 51, 105, 0)',
        duration: 0.3,
      });
      spring = gsap
        .timeline()
        .to(heartBox, { scale: 0.82, duration: 0.16, ease: 'power2.in' })
        .to(heartBox, { scale: 1, duration: 0.7, ease: 'back.out(2.5)' });
    }
  });

  function swapCount(text) {
    gsap
      .timeline()
      .to(countEl, {
        y: -10,
        opacity: 0,
        duration: 0.16,
        ease: 'power2.in',
        onComplete() { countEl.textContent = text; },
      })
      .fromTo(countEl, { y: 11, opacity: 0, scale: 1.15 }, { y: 0, opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' });
  }

  function ring() {
    for (let i = 0; i < PARTICLES; i++) {
      const dot = document.createElement('i');
      dot.className = 'spark';
      dot.style.background = i % 3 === 0 ? '#e5a83b' : ROSE;
      burst.appendChild(dot);
      const angle = (i / PARTICLES) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = RING_MIN + Math.random() * RING_VAR;
      const flight = FLIGHT_MIN + Math.random() * FLIGHT_VAR;
      gsap.fromTo(
        dot,
        { x: 0, y: 0, scale: 1 + Math.random() * 0.4 },
        {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 8,
          scale: 0.75,
          duration: flight,
          ease: 'power2.out',
          onComplete() { dot.remove(); },
        }
      );
      // The dots hold full opacity through the flight and dissolve only over the last
      // stretch, so the ring still reads a second after the click.
      gsap.to(dot, {
        opacity: 0,
        duration: FADE,
        delay: flight - FADE,
        ease: 'none',
        onComplete() { dot.remove(); },
      });
    }
    const wave = document.createElement('i');
    wave.className = 'ripple';
    burst.appendChild(wave);
    gsap.fromTo(
      wave,
      { scale: 0.5, opacity: 0.9 },
      { scale: 2.3, duration: 1.05, ease: 'power2.out', onComplete() { wave.remove(); } }
    );
    gsap.to(wave, {
      opacity: 0,
      duration: 0.4,
      delay: 0.65,
      ease: 'none',
      onComplete() { wave.remove(); },
    });
  }
});
