/**
 * Orbit loader. Two rings of dots turn around a centre mark, the inner one the other way and on a
 * shorter period. Each dot also swells and shrinks in sequence around its ring, so a swell travels
 * through the dots and they seem to chase a leader.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT = 3.6; // seconds the outer ring takes to go round once
const INNER = 0.62; // the inner ring's period as a share of the outer one
const SPIN_EASE = 'power1.inOut'; // the rings breathe: a little quicker at mid-turn
const SMALL = 0.5; // scale a dot shrinks to between swells
const PULSE = 'sine.inOut'; // curve of each dot's swell
const CORE = 1.06; // how far the centre mark swells
const CALM = 0.35; // timeScale used when the reader prefers less motion
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tweens = [];

// data-orbit holds "radius count size" in pixels.
document.querySelectorAll('[data-orbit]').forEach((orbit, ring) => {
  const [radius, count, size] = orbit.dataset.orbit.split(' ').map(Number);
  orbit.style.width = orbit.style.height = `${radius * 2}px`;

  const dots = Array.from({ length: count }, (_, index) => {
    const arm = document.createElement('i');
    const dot = document.createElement('b');
    arm.style.transform = `rotate(${(360 / count) * index}deg) translateY(${-radius}px)`;
    dot.style.cssText = `width:${size}px;height:${size}px;left:${-size / 2}px;top:${-size / 2}px`;
    arm.append(dot);
    orbit.append(arm);
    return dot;
  });

  // Odd rings turn the other way and on a shorter period.
  const direction = ring % 2 ? -1 : 1;
  const period = ORBIT * (ring % 2 ? INNER : 1);
  tweens.push(
    gsap.to(orbit, { rotation: direction * 360, duration: period, ease: SPIN_EASE, repeat: -1 }),
    gsap.fromTo(
      dots,
      { scale: SMALL },
      {
        scale: 1,
        duration: period,
        ease: PULSE,
        yoyo: true,
        repeat: -1,
        // One swell per lap: the stagger adds up to the ring's own period.
        stagger: { each: period / count, from: direction > 0 ? 'start' : 'end' },
      },
    ),
  );
});

tweens.push(gsap.to('[data-core]', { scale: CORE, duration: 1.3, ease: PULSE, yoyo: true, repeat: -1 }));

if (reduced) tweens.forEach((tween) => tween.timeScale(CALM));
