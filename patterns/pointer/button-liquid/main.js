/**
 * Liquid button. On hover a bead of fill drops into the button where the pointer entered, then
 * the level climbs behind it with a domed surface that rocks and settles like a glass just
 * poured, and keeps a faint breathing while hovered. The surface is one quadratic curve (its
 * ends set the tilt, its control point the crest) and a copy of the label is clipped by the
 * same path, so the letters fill along the surface. On leave the liquid drains.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = { radius: 6, duration: 0.28, ease: 'power2.in' }; // the bead: radius and fall to the bottom
const RISE = { duration: 1.5, ease: 'power2.out' }; // the level's climb: quick off the mark, slow to the brim
const SPLASH = { crest: 16, duration: 0.12 }; // px the surface first domes when the bead lands
const SLOSH = { duration: 2.2, cycles: 1.25, tilt: 9 }; // the surface's rocking once the level arrives
const DRAIN = { duration: 0.55, ease: 'power2.in' }; // the liquid leaving on mouse-out
const IDLE = { amplitude: 1.6, period: 2.8 }; // breathing of the surface while hovered, px and seconds
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const timed = ({ duration, ease }) => ({ duration: reduced ? 0 : duration, ease });

document.querySelectorAll('.btn').forEach((button) => {
  const svg = button.querySelector('svg');
  const [drop, body, skin] = svg.children;
  const copy = button.querySelector('.btn__copy');
  const liquid = { w: 1, h: 1, level: 0, crest: 0, tilt: 0, idle: 0 };
  const rock = { t: 0 };
  let pouring = null;
  let draining = null;
  let breathing = null;

  const paint = () => {
    const { w, h, level, crest, tilt, idle } = liquid;
    const surface = `M0 ${level - tilt} Q ${w / 2} ${level - 2 * (crest + idle * IDLE.amplitude)} ${w} ${level + tilt}`;
    const shape = `${surface} V ${h + 4} H 0 Z`;
    body.setAttribute('d', shape);
    skin.setAttribute('d', surface);
    gsap.set(copy, { clipPath: `path('${shape}')` });
  };

  const measure = () => {
    liquid.w = svg.clientWidth || 1;
    liquid.h = svg.clientHeight || 1;
    svg.setAttribute('viewBox', `0 0 ${liquid.w} ${liquid.h}`);
    liquid.level = liquid.h + 40;
    gsap.set(drop, { attr: { cx: liquid.w / 2, cy: -DROP.radius * 3, r: DROP.radius } });
    paint();
  };
  measure();

  const stop = () => {
    pouring?.kill();
    draining?.kill();
    breathing?.kill();
    breathing = null;
  };

  const pour = (clientX) => {
    stop();
    rock.t = 0;
    // The bead falls in where the pointer entered, kept away from the rounded ends.
    const box = button.getBoundingClientRect();
    const x = gsap.utils.clamp(DROP.radius * 4, box.width - DROP.radius * 4, clientX - box.left);
    const start = -DROP.radius * 3;
    pouring = gsap
      .timeline({ onUpdate: paint })
      .fromTo(drop, { attr: { cx: x, cy: start }, opacity: 1 }, { attr: { cy: liquid.h - 2 }, ...timed(DROP) }, 0)
      .set(drop, { opacity: 0 })
      .to(liquid, { level: -8, ...timed(RISE) }, DROP.duration * 0.7)
      .to(liquid, { crest: SPLASH.crest, tilt: 0, duration: SPLASH.duration, ease: 'power2.out' }, DROP.duration * 0.7)
      .to(rock, {
        t: 1,
        duration: reduced ? 0 : SLOSH.duration,
        ease: 'none',
        onUpdate() {
          const decay = (1 - rock.t) ** 2;
          const angle = rock.t * Math.PI * 2 * SLOSH.cycles;
          liquid.crest = SPLASH.crest * Math.cos(angle) * decay;
          liquid.tilt = SLOSH.tilt * Math.sin(angle) * decay;
        },
      }, DROP.duration * 0.7 + RISE.duration * 0.55)
      .add(() => {
        breathing = gsap.to(liquid, { idle: 1, duration: IDLE.period / 2, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: paint });
      });
  };

  const drain = () => {
    stop();
    gsap.set(drop, { opacity: 0 });
    draining = gsap.to(liquid, { level: liquid.h + 40, crest: 0, tilt: 6, idle: 0, ...timed(DRAIN), onUpdate: paint });
  };

  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && pour(event.clientX));
  button.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && drain());
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) pour(button.getBoundingClientRect().left + button.offsetWidth / 2);
  });
  button.addEventListener('blur', drain);
  window.addEventListener('resize', () => {
    const hovered = button.matches(':hover');
    const level = liquid.level;
    measure();
    if (hovered) {
      liquid.level = level;
      paint();
    }
  });
});
