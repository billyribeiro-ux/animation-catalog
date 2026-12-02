/**
 * Floating labels. Each label rests inside its field, where the value will go. Focusing the
 * field (or typing in it) lifts the label onto the top border: it shrinks and takes the accent
 * colour while the border opens around it in a notch. The leading icon tints and a helper line
 * fades in. Leaving an empty field lets everything settle back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOAT = 0.42; // seconds for the label to reach the border
const EASE = 'power3.out';
const LIFT = -33; // px the label rises: from its resting centre to the middle of the top border
const SMALL = 0.72; // scale of the floated label
const PAD = 6; // px of border cleared on each side of the floated label
const TINT = 0.3; // seconds for the border, icon, label colour and helper line
const ACCENT = '#4f46e5';
const LINE = '#cfd3dc';
const MUTED = '#6b7280';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration = (value) => (reduced ? 0 : value);
const fields = gsap.utils.toArray('.field');

// Lifts or settles the label and opens or closes the notch in the border around it.
function float(field, up) {
  const label = field.querySelector('.field__label');
  const notch = field.querySelector('[data-notch]');
  gsap.to(label, { y: up ? LIFT : 0, scale: up ? SMALL : 1, duration: duration(FLOAT), ease: EASE, overwrite: 'auto' });
  gsap.to(notch, { width: up ? label.offsetWidth * SMALL + PAD * 2 : 0, duration: duration(FLOAT), ease: EASE, overwrite: 'auto' });
}

function focus(field, on) {
  const input = field.querySelector('input');
  const held = on || input.value.length > 0; // a filled field keeps its label up
  float(field, held);
  gsap.to(field, { borderColor: on ? ACCENT : LINE, duration: duration(TINT), overwrite: 'auto' });
  gsap.to(field.querySelector('.field__label'), { color: on ? ACCENT : MUTED, duration: duration(TINT), overwrite: 'auto' });
  gsap.to(field.querySelector('[data-icon]'), { color: on ? ACCENT : MUTED, duration: duration(TINT), overwrite: 'auto' });
  gsap.to(field.querySelector('[data-help]'), { opacity: on ? 1 : 0, y: on ? 0 : -4, duration: duration(TINT + 0.05), ease: EASE, overwrite: 'auto' });
}

fields.forEach((field) => {
  const input = field.querySelector('input');
  input.addEventListener('focus', () => focus(field, true));
  input.addEventListener('blur', () => focus(field, false));
  // Typing lifts the label at once, before the field is ever blurred.
  input.addEventListener('input', () => float(field, true));
});

document.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
