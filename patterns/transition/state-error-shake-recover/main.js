/**
 * Invalid submit: the button checks itself, then each offending field shakes horizontally,
 * flashes its border red and slides an error note open. A simulated correction follows and
 * eases every field into a green, checked state — the way a form clears as the user fixes it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHECK_DELAY = 0.45;    // seconds the button spends "Checking…" before fields are judged
const SHAKE_DURATION = 0.85; // seconds of horizontal shake per invalid field
const SHAKE_AMPLITUDE = 13;  // px of the first swing
const AUTO_FIX_AT = 1.2;     // seconds after submit before the demo corrects the fields
const FIX_STAGGER = 0.14;    // seconds between fields clearing to the valid state
// ---------------------------------------------------------------------------------------------

const form = document.querySelector('[data-form]');
const submit = form.querySelector('[data-submit]');
const submitLabel = submit.querySelector('[data-submit-label]');
const reset = document.querySelector('[data-reset]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const fields = [...form.querySelectorAll('[data-field]')]
  .filter((el) => el.querySelector('[data-note]'))
  .map((el) => ({
    el,
    control: el.querySelector('[data-control]'),
    input: el.querySelector('input'),
    note: el.querySelector('[data-note]'),
    err: el.querySelector('.err'),
    ok: el.querySelector('.ok'),
    check: el.querySelector('[data-check]'),
    original: el.querySelector('input').dataset.original,
    fix: el.querySelector('input').dataset.fix,
  }));

const showLine = (field, ok) => {
  field.err.classList.toggle('show', !ok);
  field.ok.classList.toggle('show', ok);
};

const shake = (target, amplitude) => {
  if (reduced) return;
  gsap.fromTo(target, { x: 0 }, {
    keyframes: { x: [0, -amplitude, amplitude * 0.66, -amplitude * 0.4, amplitude * 0.2, 0] },
    duration: SHAKE_DURATION,
    ease: 'power2.out',
  });
};

// Judge the fields: flip each invalid one to the red state, open its note, shake it.
function judge() {
  const tl = gsap.timeline();
  fields.forEach((field, i) => {
    field.el.classList.add('invalid');
    showLine(field, false);
    tl.to(field.note, { height: 'auto', duration: 0.42, ease: 'power2.out' }, 0);
    tl.to(field.control, {
      keyframes: { x: [0, -SHAKE_AMPLITUDE, SHAKE_AMPLITUDE * 0.66, -SHAKE_AMPLITUDE * 0.4, SHAKE_AMPLITUDE * 0.2, 0] },
      duration: SHAKE_DURATION,
      ease: 'power2.out',
    }, i * 0.08);
  });
  return tl;
}

// Simulated correction: swap the values in and ease each field into the green, checked state.
function fix() {
  const tl = gsap.timeline();
  fields.forEach((field, i) => {
    const at = i * FIX_STAGGER;
    tl.add(() => {
      field.el.classList.remove('invalid');
      field.el.classList.add('valid');
      field.input.value = field.fix;
    }, at);
    tl.fromTo(field.input, { backgroundColor: 'rgba(46, 125, 79, 0.16)' }, { backgroundColor: 'rgba(46, 125, 79, 0)', duration: 0.9, ease: 'power2.out' }, at);
    tl.to(field.note, { opacity: 0, duration: 0.16, ease: 'power1.in' }, at);
    tl.add(() => showLine(field, true), at + 0.16);
    tl.to(field.note, { opacity: 1, duration: 0.22, ease: 'power1.out' }, at + 0.16);
    tl.fromTo(field.check, { scale: 0.6, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.2)' }, at);
  });
  return tl;
}

const allValid = () => fields.every((field) => field.el.classList.contains('valid'));

let flow = null;

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (allValid()) {
    gsap.fromTo(submit, { scale: 0.97 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    return;
  }
  submit.classList.add('working');
  submitLabel.textContent = 'Checking…';

  flow = gsap.timeline()
    .add(judge, CHECK_DELAY)
    .add(() => {
      submit.classList.remove('working');
      submitLabel.textContent = 'Create workspace';
      shake(submit, 5);
    }, CHECK_DELAY + 0.95)
    .add(fix, AUTO_FIX_AT);
});

reset.addEventListener('click', () => {
  if (flow) flow.kill();
  gsap.killTweensOf([submit, ...fields.flatMap((f) => [f.control, f.note, f.input, f.check])]);
  submit.classList.remove('working');
  submitLabel.textContent = 'Create workspace';
  fields.forEach((field) => {
    field.el.classList.remove('invalid', 'valid');
    field.input.value = field.original;
    showLine(field, false);
    gsap.set(field.note, { height: 0, opacity: 1 });
    gsap.set(field.check, { scale: 0.6, rotation: -40 });
    gsap.set(field.control, { x: 0 });
  });
  gsap.set(submit, { x: 0, scale: 1 });
});

// Typing in a field clears its error immediately, the way a live form would.
fields.forEach((field) => {
  field.input.addEventListener('input', () => {
    if (field.el.classList.contains('invalid')) {
      field.el.classList.remove('invalid');
      gsap.to(field.note, { height: 0, duration: 0.3, ease: 'power2.in' });
    }
  });
});

gsap.from('.intro > *', { y: 26, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07 });
gsap.from('.panel', { y: 30, autoAlpha: 0, duration: 0.8, ease: 'power3.out', delay: 0.15 });
