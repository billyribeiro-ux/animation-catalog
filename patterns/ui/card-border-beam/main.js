/**
 * Card border beam: a luminous conic-gradient rotor sweeps around each card's clipped border
 * ring while a blurred twin projects a matching ambient glow onto the surrounding surface.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_DURATION = 3.2; // seconds for the featured beam to orbit the card border once
const SIDE_DURATION = 4.4; // seconds for the secondary tier beams to complete one orbit
const START_ANGLES = [220, 28, 120]; // initial beam angles in degrees per card
const HOVER_BOOST = 1.9; // timeScale multiplier when hovering a card
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-beam-card]')];

cards.forEach((card, index) => {
  const rotors = [...card.querySelectorAll('[data-rotor]')];
  const isFeatured = card.classList.contains('is-featured');
  const startAngle = START_ANGLES[index % START_ANGLES.length];
  const duration = isFeatured ? BEAM_DURATION : SIDE_DURATION;

  gsap.set(rotors, { rotation: startAngle });
  const tween = gsap.to(rotors, {
    rotation: startAngle + 360,
    duration,
    ease: 'none',
    repeat: -1,
  });

  card.addEventListener('pointerenter', () => {
    gsap.to(tween, { timeScale: HOVER_BOOST, duration: 0.45, ease: 'power2.out' });
  });
  card.addEventListener('pointerleave', () => {
    gsap.to(tween, { timeScale: 1, duration: 0.6, ease: 'power2.out' });
  });
});
