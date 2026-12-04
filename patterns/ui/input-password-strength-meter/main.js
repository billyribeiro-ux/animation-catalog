/**
 * Segmented password strength meter. Every keystroke re-scores the field; filled segments
 * stretch to the new score, take the level's colour, the strength word swaps through a small
 * vertical roll, and the requirement list ticks itself off.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const METER_DURATION = 0.55; // seconds a segment takes to fill or empty
const SEGMENT_STAGGER = 0.06; // seconds between segments filling
const LABEL_SWAP = 0.18; // seconds for each half of the strength-word roll
// ---------------------------------------------------------------------------------------------

const LEVELS = [
  { label: 'Strength', color: '#667084' },
  { label: 'Weak', color: '#e5533d' },
  { label: 'Fair', color: '#e5a13d' },
  { label: 'Good', color: '#d9c34a' },
  { label: 'Strong', color: '#4caf6e' },
];

const input = document.querySelector('[data-pass-input]');
const toggle = document.querySelector('[data-toggle]');
const fills = [...document.querySelectorAll('[data-seg-fill]')];
const word = document.querySelector('[data-strength]');
const rules = [...document.querySelectorAll('[data-rule]')];

const CHECKS = {
  len: (pw) => pw.length >= 8,
  case: (pw) => /[a-z]/.test(pw) && /[A-Z]/.test(pw),
  num: (pw) => /\d/.test(pw),
  sym: (pw) => /[^A-Za-z0-9]/.test(pw),
};

let shownLabel = 'Strength';

function update() {
  const pw = input.value;
  const met = Object.keys(CHECKS).map((key) => CHECKS[key](pw));
  const score = met.filter(Boolean).length;
  const level = LEVELS[score];

  fills.forEach((fill, index) => {
    const on = index < score;
    gsap.to(fill, {
      scaleX: on ? 1 : 0,
      duration: METER_DURATION,
      ease: 'power3.inOut',
      delay: on ? index * SEGMENT_STAGGER : 0,
      overwrite: 'auto',
    });
    if (on) gsap.to(fill, { backgroundColor: level.color, duration: METER_DURATION, overwrite: 'auto' });
  });

  if (level.label !== shownLabel) {
    shownLabel = level.label;
    gsap.killTweensOf(word);
    gsap
      .timeline()
      .to(word, { yPercent: -115, opacity: 0, duration: LABEL_SWAP, ease: 'power2.in' })
      .add(() => {
        word.textContent = level.label;
        word.style.color = level.color;
      })
      .fromTo(word, { yPercent: 115, opacity: 0 }, { yPercent: 0, opacity: 1, duration: LABEL_SWAP + 0.06, ease: 'power2.out' });
  } else {
    word.style.color = level.color;
  }

  rules.forEach((li, index) => {
    const on = met[index];
    if (li.classList.contains('met') === on) return;
    li.classList.toggle('met', on);
    gsap.fromTo(li, { opacity: 0.35 }, { opacity: 1, duration: 0.45, ease: 'power2.out', clearProps: 'opacity' });
  });
}

toggle.addEventListener('click', () => {
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  toggle.textContent = hidden ? 'Hide' : 'Show';
  input.focus();
});

input.addEventListener('input', update);
update();
