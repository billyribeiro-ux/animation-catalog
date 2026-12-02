/**
 * Value tween. The figure on screen is a number in an object; choosing an amount tweens that
 * number to the new value and re-renders on every update, so the digits roll through the
 * values in between. The meal estimate and the button label read from the same number, and an
 * elastic swell marks the change.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TWEEN = 0.6; // seconds for the amount to travel between two values
const EASE = 'power2.inOut'; // travel curve
const POP = 1.08; // scale the figure starts at, settling back to 1
const POP_EASE = 'elastic.out(1, 0.55)'; // settle curve of that swell
const MEALS_PER_DOLLAR = 4;
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const figure = card.querySelector('[data-figure]');
const meals = card.querySelector('[data-meals]');
const per = card.querySelector('[data-per]');
const cta = card.querySelector('[data-cta]');
const amounts = gsap.utils.toArray('[data-amount]');
const seg = card.querySelector('[data-period]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const shown = { value: 50 }; // the figure on screen; tweened, never set directly
const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;

function render() {
  const value = Math.round(shown.value);
  figure.textContent = money(value);
  meals.textContent = (value * MEALS_PER_DOLLAR).toLocaleString('en-US');
  cta.textContent = `Donate ${money(value)}`;
}

function choose(button) {
  amounts.forEach((other) => {
    const on = other === button;
    other.classList.toggle('is-active', on);
    other.setAttribute('aria-pressed', String(on));
  });
  // overwrite so a second choice starts from wherever the figure is now
  gsap.to(shown, { value: Number(button.dataset.amount), duration: seconds(TWEEN), ease: EASE, overwrite: true, onUpdate: render });
  gsap.fromTo(figure, { scale: POP }, { scale: 1, duration: seconds(0.9), ease: POP_EASE, overwrite: true });
}

amounts.forEach((button) => button.addEventListener('click', () => choose(button)));

// Frequency is plain context: it only changes the wording after the figure.
seg.addEventListener('click', (event) => {
  const button = event.target.closest('[data-frequency]');
  if (!button) return;
  seg.dataset.period = button.dataset.frequency;
  seg.querySelectorAll('[data-frequency]').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
  per.textContent = button.dataset.frequency === 'monthly' ? 'each month' : '';
});

card.addEventListener('submit', (event) => event.preventDefault());
