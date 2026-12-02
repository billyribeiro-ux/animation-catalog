/**
 * Tag input. Tags are pills inside the field and the text input follows the last one. A tag
 * pops in with a back-out overshoot and a small twist when it is added (Enter, comma or a
 * suggestion) and pops out, swelling then shrinking as it fades, when it is removed. Flip
 * slides the remaining tags and the input shut.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const POP_IN = 0.7; // seconds for a new tag to pop in
const POP_OUT = 0.32; // seconds for a removed tag to shrink and fade
const OVERSHOOT = 2.6; // back-out overshoot of a new tag
const TWIST = 8; // degrees a new tag starts rotated
const REFLOW = 0.45; // seconds for the remaining tags to slide shut
const MAX_TAGS = 6;
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const input = document.querySelector('[data-input]');
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
const tags = () => gsap.utils.toArray('[data-tag]').filter((tag) => !tag.dataset.leaving);

function tally() {
  count.textContent = tags().length;
  input.placeholder = tags().length ? '' : 'Add a topic…';
}

function add(label) {
  label = label.trim().replace(/,+$/, '');
  const existing = tags();
  if (!label || existing.length >= MAX_TAGS) return;
  const twin = existing.find((tag) => tag.dataset.label === label);
  if (twin) {
    // Already there: nudge the existing tag instead of adding a second one.
    gsap.fromTo(twin, { x: -5 }, { x: 0, duration: seconds(0.5), ease: 'elastic.out(1, 0.3)' });
    return;
  }
  const state = Flip.getState(existing);
  const tag = document.createElement('span');
  const remove = document.createElement('button');
  tag.className = 'tag';
  tag.dataset.tag = '';
  tag.dataset.label = label;
  remove.type = 'button';
  remove.setAttribute('aria-label', `Remove ${label}`);
  remove.textContent = '×';
  tag.append(label, remove);
  field.insertBefore(tag, input);
  gsap.fromTo(
    tag,
    { scale: 0.4, rotation: -TWIST, opacity: 0 },
    { scale: 1, rotation: 0, opacity: 1, duration: seconds(POP_IN), ease: `back.out(${OVERSHOOT})` },
  );
  Flip.from(state, { duration: seconds(REFLOW), ease: 'power3.out' });
  input.value = '';
  tally();
}

function remove(tag) {
  tag.dataset.leaving = '';
  const state = Flip.getState(tags());
  const box = field.getBoundingClientRect();
  const rect = tag.getBoundingClientRect();
  // Lift the tag out of the flow where it stands so the row can close while it fades.
  gsap.set(tag, { position: 'absolute', left: rect.left - box.left, top: rect.top - box.top, zIndex: 2 });
  Flip.from(state, { duration: seconds(REFLOW), ease: 'power3.out' });
  gsap.timeline({ onComplete: () => tag.remove() })
    .to(tag, { scale: 1.15, duration: seconds(0.1), ease: 'power2.out' })
    .to(tag, { scale: 0.4, opacity: 0, duration: seconds(POP_OUT), ease: 'power2.in' });
  tally();
}

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    add(input.value);
  } else if (event.key === 'Backspace' && !input.value) {
    const last = tags().pop();
    if (last) remove(last);
  }
});
field.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) remove(button.closest('[data-tag]'));
  else input.focus();
});
document.querySelectorAll('[data-suggest]').forEach((chip) => chip.addEventListener('click', () => add(chip.textContent)));
