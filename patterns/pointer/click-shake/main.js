/**
 * Click shake: a wrong answer rattles the whole card back and forth with a slight tilt, each
 * swing smaller and slower than the last, while the chosen option turns red, the correct one
 * turns green and the answer bar changes. A right answer only marks the card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWINGS = [-18, 16, -13, 10, -7, 5, -3, 1, 0]; // px of each swing; the tail dies down
const STEP = 0.08; // seconds of the first swing
const GROWTH = 0.12; // extra duration per swing, as a share of STEP
const TILT = 0.5; // degrees of rotation at the first swing
const ANSWER = 'esperar';
const CHECK =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 5" /></svg>';
const CROSS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>';
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const card = document.querySelector('[data-card]');
const options = [...card.querySelectorAll('[data-option]')];
const verdict = card.querySelector('[data-verdict]');
const next = card.querySelector('[data-next]');
const progress = document.querySelector('[data-progress]');
const hearts = [...document.querySelectorAll('[data-heart]')];

// Each swing is its own step so the amplitude can fall while the timing stretches out.
const rattle = () => {
  const timeline = gsap.timeline();
  SWINGS.forEach((x, index) =>
    timeline.to(card, {
      x,
      rotation: TILT * (x / SWINGS[0]),
      duration: STEP * (1 + index * GROWTH),
      ease: 'sine.inOut',
    }),
  );
};

const loseLife = () => {
  const heart = [...hearts].reverse().find((item) => !item.dataset.lost);
  if (!heart) return;
  heart.dataset.lost = 'true';
  gsap
    .timeline()
    .to(heart, { scale: 1.35, rotation: -12, duration: 0.14, ease: 'power2.out' })
    .to(heart, { scale: 0.8, rotation: 0, opacity: 0.25, duration: 0.4, ease: 'back.in(2)' });
};

options.forEach((option) =>
  option.addEventListener('click', () => {
    if (card.dataset.answered) return;
    const right = option.dataset.option === ANSWER;
    card.dataset.answered = 'true';
    card.dataset.result = right ? 'right' : 'wrong';
    option.classList.add(right ? 'is-right' : 'is-wrong');
    option.querySelector('.mark').innerHTML = right ? CHECK : CROSS;
    if (right) {
      progress.style.width = '50%';
    } else {
      const solution = options.find((item) => item.dataset.option === ANSWER);
      solution.classList.add('is-right');
      solution.querySelector('.mark').innerHTML = CHECK;
      if (!reducedMotion) rattle();
      loseLife();
    }
    gsap.from(card.querySelectorAll('.mark svg'), { scale: 0, duration: 0.45, ease: 'back.out(4)', stagger: 0.08 });
    verdict.textContent = right ? 'Nice. «Esperar» means to wait.' : 'Not quite. «Esperar» means to wait.';
    next.textContent = 'Got it';
  }),
);

// "Got it" hands the card back, ready to be answered again.
next.addEventListener('click', () => {
  delete card.dataset.answered;
  delete card.dataset.result;
  options.forEach((option) => {
    option.classList.remove('is-right', 'is-wrong');
    option.querySelector('.mark').innerHTML = '';
  });
  verdict.textContent = 'Pick the verb that means «to wait».';
  next.textContent = 'Check';
});
