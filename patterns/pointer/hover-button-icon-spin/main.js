/**
 * Button icon spin: hovering a button ramps its icon into smooth continuous rotation with a
 * crisp torque ease-in; leaving settles the icon cleanly onto the next upright 360-degree turn
 * so asymmetric geometry never stops crooked.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SPEED = 215; // degrees per second while hovered
const RAMP_RATE = 7.5; // angular acceleration damping on hover enter
const SETTLE_DURATION = 0.65; // seconds to coast to the next clean 360-degree stop on leave
const SETTLE_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const buttons = [...document.querySelectorAll('[data-spin-btn]')].map((el) => {
  const state = {
    el,
    rotor: el.querySelector('[data-rotor]'),
    readout: el.querySelector('[data-deg]'),
    hovered: false,
    angle: 0,
    speed: 0,
    settleTween: null,
  };

  el.addEventListener('pointerenter', () => {
    state.hovered = true;
    el.classList.add('is-hovered');
    if (state.settleTween) {
      state.settleTween.kill();
      state.settleTween = null;
    }
  });

  el.addEventListener('pointerleave', () => {
    state.hovered = false;
    el.classList.remove('is-hovered');
    state.speed = 0;
    const nextTurn = Math.ceil((state.angle + 20) / 360) * 360;
    state.settleTween = gsap.to(state, {
      angle: nextTurn,
      duration: SETTLE_DURATION,
      ease: SETTLE_EASE,
      onUpdate: () => apply(state),
      onComplete: () => {
        state.angle = 0;
        apply(state);
        state.settleTween = null;
      },
    });
  });

  return state;
});

function apply(s) {
  const mod = ((s.angle % 360) + 360) % 360;
  s.rotor.style.transform = `rotate(${s.angle.toFixed(1)}deg)`;
  if (s.readout) s.readout.textContent = `${String(Math.round(mod)).padStart(3, '0')}°`;
}

function tick(_time, deltaMs) {
  const dt = Math.min(deltaMs / 1000, 0.25);

  for (const s of buttons) {
    if (!s.hovered) continue;
    s.speed += (SPIN_SPEED - s.speed) * (1 - Math.exp(-RAMP_RATE * dt));
    s.angle += s.speed * dt;
    apply(s);
  }
}

gsap.ticker.add(tick);
