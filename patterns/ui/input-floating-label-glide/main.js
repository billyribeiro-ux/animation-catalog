/**
 * Floating label. The label rests inside the field, in the placeholder position. On
 * focus it glides up into the label slot while shrinking, tightening and taking the
 * accent colour; a small helper note fades in under the field. On blur the label only
 * settles back down if the field holds no value, so filled fields keep their floated
 * label.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = -30; // px the label travels to its floating position
const SCALE = 0.68; // size of the floating label relative to resting
const MOVE = 0.55; // seconds for the glide
// ---------------------------------------------------------------------------------------------

const nameInput = document.querySelector('[data-name]');
const preview = document.querySelector('[data-preview]');

nameInput.addEventListener('input', () => {
  const value = nameInput.value.trim();
  preview.textContent = value || 'Your name here';
  preview.classList.toggle('empty', !value);
});

document.querySelectorAll('[data-field]').forEach((field) => {
  const input = field.querySelector('input');
  const label = field.querySelector('[data-label]');
  const hint = field.querySelector('[data-hint]');

  gsap.set(hint, { opacity: 0, y: 4 });

  const float = () => {
    field.classList.add('floated');
    gsap.to(label, { y: RISE, scale: SCALE, duration: MOVE, ease: 'power3.out' });
    gsap.to(hint, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
  };

  const settle = () => {
    if (input.value.trim()) return; // keep the label up while the field holds a value
    field.classList.remove('floated');
    gsap.to(label, { y: 0, scale: 1, duration: MOVE, ease: 'power3.inOut' });
    gsap.to(hint, { opacity: 0, y: 4, duration: 0.3, ease: 'power2.in' });
  };

  input.addEventListener('focus', float);
  input.addEventListener('blur', settle);
});
