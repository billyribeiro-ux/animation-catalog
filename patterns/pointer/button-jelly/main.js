/**
 * Jelly button. Hover squashes the gummy wider and flatter, then keeps it alive with a slow
 * jelly rock between the squashed shape and a rebound just past rest, so it never sits dead
 * while hovered; the label rides every swing with more give. Leaving lets it settle with one
 * last elastic wobble. A press squashes deeper and releasing it springs into the dying spring,
 * by pointer, touch or keyboard (Space and Enter). The gummy's shadow spreads with the squash,
 * because the whole box is what scales.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOVER = { spread: 1.18, squash: 0.8 }; // scaleX and scaleY at the deepest point of the hover squish
const PRESS = { spread: 1.32, squash: 0.66 }; // the same for a press
const SQUISH = { duration: 0.14, ease: 'power2.out' }; // the way down
const SPRING = { duration: 1.7, swings: 2, decay: 3.5 }; // the wobble back: seconds, full swings, how fast they die
const LABEL = { give: 1.6, decay: 2.2 }; // the label wobbles this much further and dies this much slower
const BREATHE = { give: 0.35, duration: 1.4 }; // the hover loop rocks this far past rest, this slow
const GLOW = 'brightness(1.1)'; // filter while hovered
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.jelly').forEach((jelly) => {
  const label = jelly.querySelector('.jelly__label');
  const spring = { t: 1, spread: 1, squash: 1 };
  let motion = null;
  let ambient = null;
  let hovered = false;

  // A damped spring on a tweened clock: the scale swings between the squashed shape and an
  // overshoot the other way, dying out across SPRING.duration.
  const apply = () => {
    const wave = Math.cos(spring.t * Math.PI * 2 * SPRING.swings);
    const x = spring.spread - 1;
    const y = spring.squash - 1;
    const body = wave * Math.exp(-SPRING.decay * spring.t);
    gsap.set(jelly, { scaleX: 1 + x * body, scaleY: 1 + y * body });
    if (label) {
      const inner = wave * Math.exp(-LABEL.decay * spring.t);
      gsap.set(label, { scaleX: 1 + x * LABEL.give * inner, scaleY: 1 + y * LABEL.give * inner });
    }
  };

  // While hovered the gummy never settles into a dead still: it dwells on the squashed shape,
  // then rocks slowly between it and a rebound just past rest, label riding every swing.
  const breathe = () => {
    if (reduced) return;
    ambient?.kill();
    const x = (HOVER.spread - 1) * BREATHE.give;
    const y = (HOVER.squash - 1) * BREATHE.give;
    const tall = { scaleX: 1 - x, scaleY: 1 - y };
    const squashed = { scaleX: HOVER.spread, scaleY: HOVER.squash };
    const ride = (shape) => ({ scaleX: 1 + (shape.scaleX - 1) * LABEL.give, scaleY: 1 + (shape.scaleY - 1) * LABEL.give });
    const up = BREATHE.duration * 0.36; // squashed -> rebound
    const down = BREATHE.duration * 0.36; // rebound -> squashed
    const hold = BREATHE.duration * 0.28; // dwell on the squashed shape
    ambient = gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' } })
      .to(jelly, { ...tall, duration: up })
      .to(jelly, { ...squashed, duration: down })
      .to(jelly, { ...squashed, duration: hold });
    if (label) {
      ambient
        .to(label, { ...ride(tall), duration: up }, 0)
        .to(label, { ...ride(squashed), duration: down }, up)
        .to(label, { ...ride(squashed), duration: hold }, up + down);
    }
  };

  const release = () => {
    ambient?.kill();
    motion?.kill();
    motion = gsap.to(spring, { t: 1, duration: SPRING.duration, ease: 'none', onUpdate: apply, onComplete: () => (hovered ? breathe() : gsap.set(label ? [jelly, label] : jelly, { scaleX: 1, scaleY: 1 })) });
  };

  const squish = ({ spread, squash }) => {
    if (reduced) return;
    ambient?.kill();
    motion?.kill();
    Object.assign(spring, { spread, squash, t: 0 });
    motion = gsap.timeline().to(jelly, { scaleX: spread, scaleY: squash, ...SQUISH }, 0);
    if (label) {
      motion.to(label, { scaleX: 1 + (spread - 1) * LABEL.give, scaleY: 1 + (squash - 1) * LABEL.give, ...SQUISH }, 0);
    }
    motion.add(hovered ? breathe : release);
  };

  let glow = null;
  jelly.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    glow?.kill();
    glow = gsap.to(jelly, { filter: GLOW, duration: 0.25 });
    squish(HOVER);
  });
  jelly.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    ambient?.kill();
    motion?.kill();
    glow?.kill();
    glow = gsap.to(jelly, { filter: 'brightness(1)', duration: 0.35 });
    const settle = { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' };
    gsap.to(jelly, settle);
    if (label) gsap.to(label, { ...settle });
  });
  jelly.addEventListener('pointerdown', () => squish(PRESS));
  jelly.addEventListener('pointerup', release);
  jelly.addEventListener('pointercancel', release);
  jelly.addEventListener('keydown', (event) => (event.key === ' ' || event.key === 'Enter') && !event.repeat && squish(PRESS));
  jelly.addEventListener('keyup', (event) => (event.key === ' ' || event.key === 'Enter') && release());
});
