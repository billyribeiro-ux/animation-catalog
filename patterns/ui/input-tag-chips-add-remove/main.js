/**
 * Tag input with chips. A comma (or Enter) commits the field's contents as a rounded chip
 * that springs in with a scale pop; the × on a chip collapses its width, padding and margin,
 * so the row reflows while neighbours slide into the freed space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHIP_POP_DURATION = 1.15; // seconds a new chip takes to spring in
const CHIP_POP_EASE = 'back.out(2.4)'; // spring used when a chip lands
const CHIP_COLLAPSE_DURATION = 0.55; // seconds a removed chip takes to fold away
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const input = document.querySelector('[data-tag-input]');

function addChip(label) {
  const text = label.trim();
  if (!text) return false;
  const existing = [...field.querySelectorAll('[data-chip]')].find((chip) => chip.dataset.label === text);
  if (existing) {
    gsap.fromTo(existing, { scale: 1.07 }, { scale: 1, duration: 0.45, ease: 'power2.out', clearProps: 'transform' });
    return true;
  }
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.dataset.chip = '';
  chip.dataset.label = text;
  chip.textContent = text;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.dataset.remove = '';
  remove.setAttribute('aria-label', `Remove ${text}`);
  remove.textContent = '×';
  chip.appendChild(remove);
  field.insertBefore(chip, input);
  gsap.from(chip, {
    scale: 0.4,
    y: 10,
    opacity: 0,
    duration: CHIP_POP_DURATION,
    ease: CHIP_POP_EASE,
    transformOrigin: 'left center',
  });
  return true;
}

function removeChip(chip) {
  if (!chip || chip.dataset.removing) return;
  chip.dataset.removing = 'true';
  chip.style.width = `${chip.offsetWidth}px`;
  gsap.to(chip, {
    width: 0,
    paddingLeft: 0,
    paddingRight: 0,
    marginLeft: 0,
    marginRight: 0,
    scale: 0.5,
    opacity: 0,
    duration: CHIP_COLLAPSE_DURATION,
    ease: 'power3.in',
    onComplete: () => chip.remove(),
  });
}

function commitPending() {
  if (!input.value.includes(',')) return;
  const parts = input.value.split(',');
  input.value = parts.pop();
  parts.forEach((part) => addChip(part));
}

input.addEventListener('input', commitPending);

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    if (addChip(input.value)) input.value = '';
  } else if (event.key === 'Backspace' && !input.value) {
    const chips = field.querySelectorAll('[data-chip]');
    if (chips.length) removeChip(chips[chips.length - 1]);
  }
});

field.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('[data-remove]')) input.focus();
});

field.addEventListener('click', (event) => {
  const button = event.target.closest('[data-remove]');
  if (button) removeChip(button.closest('[data-chip]'));
});
