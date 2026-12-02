/**
 * Border gradient rotate: hovering a card smoothly ramps up angular velocity and illuminates
 * a conic-gradient border and diffused outer halo, orbiting continuously while hovered and
 * coasting smoothly to a stop when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROTATE_SPEED = 185; // degrees per second while hovered
const SPIN_UP = 8; // acceleration damping rate on hover enter
const COAST_DOWN = 3.6; // deceleration damping rate on hover leave
const GLOW_RATE = 9; // fade speed for the conic border and halo
const START_ANGLE = 28; // resting conic gradient angle in degrees
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-gradient-card]')].map((el) => ({
  el,
  readout: el.querySelector('[data-angle]'),
  hovered: false,
  angle: START_ANGLE,
  speed: 0,
  glow: 0,
}));

cards.forEach((card) => {
  card.el.addEventListener('pointerenter', () => {
    card.hovered = true;
    card.el.classList.add('is-hovered');
  });
  card.el.addEventListener('pointerleave', () => {
    card.hovered = false;
    card.el.classList.remove('is-hovered');
  });
});

function tick(_time, deltaMs) {
  const dt = Math.min(deltaMs / 1000, 0.25);

  for (const card of cards) {
    const targetSpeed = card.hovered ? ROTATE_SPEED : 0;
    const rate = card.hovered ? SPIN_UP : COAST_DOWN;
    card.speed += (targetSpeed - card.speed) * (1 - Math.exp(-rate * dt));

    const targetGlow = card.hovered ? 1 : 0;
    card.glow += (targetGlow - card.glow) * (1 - Math.exp(-GLOW_RATE * dt));

    if (card.speed > 0.1 || card.glow > 0.002) {
      card.angle = (card.angle + card.speed * dt) % 360;
      card.el.style.setProperty('--angle', `${card.angle.toFixed(1)}deg`);
      card.el.style.setProperty('--glow', card.glow.toFixed(3));
      card.readout.textContent = `${String(Math.round(card.angle)).padStart(3, '0')}°`;
    }
  }
}

gsap.ticker.add(tick);
