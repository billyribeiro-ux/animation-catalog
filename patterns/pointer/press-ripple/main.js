/**
 * Press feedback: the control squashes under the press and springs back on release, an ink
 * ripple spreads from the exact point pressed inside it, and a ring ripples outward past its
 * edge. Mouse, touch, pen and the keyboard (Enter and Space press from the centre) all get it.
 * While the pointer rests on the control, pulse rings keep radiating from it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SQUASH = { x: 0.955, y: 0.9 }; // scale of the control while pressed
const PRESS = { duration: 0.12, ease: 'power2.out' }; // down...
const RELEASE = { duration: 0.7, ease: 'elastic.out(1, 0.4)' }; // ...and back up
const RIPPLE = { duration: 0.75, ease: 'power2.out' }; // the ink spreading inside
const RING = { duration: 0.95, ease: 'power2.out' }; // the ring travelling outward
const INK = 0.16; // starting opacity of the ink inside the control
const RING_OPACITY = 0.9; // starting opacity of the press ring
const RING_REACH = 1.35; // how far past the control's farthest corner the ring travels
const PULSE_LIFE = 1.2; // seconds one pulse ring lives while hovered
const PULSE_SCALE = 1.6; // how far a pulse ring grows
const PULSE_OPACITY = 0.85; // starting opacity of a pulse ring
const PULSE_EASE = 'sine.out';
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const control = document.querySelector('[data-press]');
const clip = control.querySelector('.cta__clip');
const pulses = [...control.querySelectorAll('.pulse')];
let pressed = false;
const beat = []; // the running pulse tweens

const still = () => {
  beat.splice(0).forEach((tween) => tween.kill());
  gsap.set(pulses, { opacity: 0 });
};

// Hover: rings set off one after another and keep radiating until the pointer leaves.
const pulse = () => {
  still();
  pulses.forEach((ring, index) => {
    beat.push(
      gsap.fromTo(
        ring,
        { scale: 1, opacity: PULSE_OPACITY },
        {
          scale: PULSE_SCALE,
          opacity: 0,
          duration: PULSE_LIFE,
          ease: PULSE_EASE,
          delay: (index * PULSE_LIFE) / pulses.length,
          repeat: -1,
        },
      ),
    );
  });
};

/** A ripple from a point inside the control: ink that stays inside, a ring that leaves it. */
const spread = (x, y) => {
  const box = control.getBoundingClientRect();
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const drop = (parent, className, radius) => {
    const element = document.createElement('span');
    element.className = className;
    element.setAttribute('aria-hidden', 'true');
    Object.assign(element.style, {
      left: `${x - radius}px`,
      top: `${y - radius}px`,
      width: `${radius * 2}px`,
      height: `${radius * 2}px`,
    });
    parent.append(element);
    return element;
  };
  const ink = drop(clip, 'cta__ink', reach);
  gsap.fromTo(ink, { scale: 0, opacity: INK }, { scale: 1, opacity: 0, ...RIPPLE, onComplete: () => ink.remove() });
  const ring = drop(control, 'cta__ring', reach * RING_REACH);
  gsap.fromTo(ring, { scale: 0, opacity: RING_OPACITY }, { scale: 1, opacity: 0, ...RING, onComplete: () => ring.remove() });
};

const press = (x, y) => {
  if (pressed) return;
  pressed = true;
  gsap.to(control, { scaleX: SQUASH.x, scaleY: SQUASH.y, ...PRESS, overwrite: 'auto' });
  spread(x, y);
};

const release = () => {
  if (!pressed) return;
  pressed = false;
  gsap.to(control, { scaleX: 1, scaleY: 1, ...RELEASE, overwrite: 'auto' });
};

control.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse' && !reducedMotion) pulse();
});
control.addEventListener('pointerleave', still);
control.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const box = control.getBoundingClientRect();
  press(event.clientX - box.left, event.clientY - box.top);
});
// A scroll that starts on touch cancels the pointer; the control springs back.
['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => control.addEventListener(type, release));

control.addEventListener('keydown', (event) => {
  if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
  const box = control.getBoundingClientRect();
  press(box.width / 2, box.height / 2);
});
control.addEventListener('keyup', release);
control.addEventListener('blur', release);
