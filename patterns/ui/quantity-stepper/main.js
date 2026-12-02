/**
 * Quantity stepper with rolling digits. Each digit is a vertical strip of 0–9 behind a clipped
 * window; changing the value slides the strip to the new digit. The quantity uses one strip and
 * the line total three more, so the price rolls in step with the stepper.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN = 1; // smallest quantity
const MAX = 6; // largest quantity (the edition limits orders)
const ROLL = 0.6; // seconds a digit takes to roll into place
const EASE = 'power4.out'; // roll curve: a quick start and a soft landing
const PLACES = 3; // digit strips in the total
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fills `element` with digit strips and returns a setter that rolls them to a value. */
function odometer(element, places) {
  const strips = [];
  for (let place = places - 1; place >= 0; place--) {
    const strip = document.createElement('span');
    strip.className = 'odo__strip';
    strip.setAttribute('aria-hidden', 'true');
    strip.innerHTML = Array.from({ length: 10 }, (_, digit) => `<span>${digit}</span>`).join('');
    element.append(strip);
    strips.push({ strip, place });
  }
  return (value) => {
    strips.forEach(({ strip, place }) => {
      const digit = Math.floor(value / 10 ** place) % 10;
      // A strip is ten digits tall, so one digit is ten percent of its height.
      gsap.to(strip, { yPercent: -digit * 10, duration: reduced ? 0 : ROLL, ease: EASE, overwrite: 'auto' });
    });
  };
}

const dec = document.querySelector('[data-dec]');
const inc = document.querySelector('[data-inc]');
const spin = document.querySelector('.stepper__window');
const sizes = gsap.utils.toArray('[data-price]');

const rollQuantity = odometer(document.querySelector('[data-qty]'), 1);
const rollTotal = odometer(document.querySelector('[data-total]'), PLACES);

let quantity = MIN;
let price = Number(sizes[0].dataset.price);

function render() {
  rollQuantity(quantity);
  rollTotal(quantity * price);
  dec.disabled = quantity === MIN;
  inc.disabled = quantity === MAX;
  spin.setAttribute('aria-valuenow', quantity);
}

function setQuantity(value) {
  quantity = gsap.utils.clamp(MIN, MAX, value);
  render();
}

inc.addEventListener('click', () => setQuantity(quantity + 1));
dec.addEventListener('click', () => setQuantity(quantity - 1));

spin.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowUp' || event.key === 'ArrowRight') setQuantity(quantity + 1);
  else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') setQuantity(quantity - 1);
  else return;
  event.preventDefault();
});

// Changing the size changes the unit price, so the total rolls to the new amount.
sizes.forEach((size) =>
  size.addEventListener('click', () => {
    sizes.forEach((other) => other.setAttribute('aria-checked', String(other === size)));
    price = Number(size.dataset.price);
    render();
  }),
);

render();
