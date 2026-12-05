/**
 * Magic eight ball. A press shakes the orb; the dark gel inside sloshes with inertia
 * (it counter-rotates against the shake on a delay), bubbles churn up, and the answer
 * die rises through the viscous fluid to settle face-up in the window as the verdict
 * chip stamps in beneath the orb.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHAKE = 0.7; // seconds of orbital shake
const SLOSH_LAG = 0.08; // seconds the gel trails behind the shell
const RISE_AT = 0.7; // seconds when the die starts rising
const RISE_TIME = 0.55; // seconds for the die to reach the window
const VERDICT_AT = 1.3; // seconds when the verdict chip stamps in
const BUBBLES = 12; // bubbles per consultation
const ANSWERS = [
  'IT IS CERTAIN',
  'OUTLOOK GOOD',
  'SIGNS POINT TO YES',
  'WITHOUT A DOUBT',
  'ASK AGAIN LATER',
  'VERY DOUBTFUL',
  'REPLY HAZY — TRY AT DAWN',
];
// ---------------------------------------------------------------------------------------------

const orb = document.querySelector('.orb');
const sway = document.querySelector('[data-sway]');
const fluid = document.querySelector('[data-fluid]');
const die = document.querySelector('[data-die]');
const answerEl = document.querySelector('[data-answer]');
const verdict = document.querySelector('[data-verdict]');
const shadow = document.querySelector('[data-shadow]');

let index = 0;
let playing = false;

// Idle states: the die rests low and dim in the gel; the visuals breathe while the button
// itself stays still, so the press target never moves under the pointer.
gsap.set(die, { yPercent: 52, scale: 0.9, autoAlpha: 0.35 });
const visual = document.querySelector('[data-visual]');
gsap.to(visual, { y: -8, duration: 5.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
gsap.to(shadow, { scaleX: 0.93, duration: 5.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
gsap.to(sway, { rotation: 1.6, duration: 5.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });

function play() {
  if (playing) return;
  playing = true;
  const answer = ANSWERS[index++ % ANSWERS.length];

  fluid.querySelectorAll('.bub').forEach((b) => b.remove());
  verdict.textContent = 'CONSULTING THE INK';
  verdict.classList.add('dim');
  answerEl.textContent = 'ASK ME';

  const tl = gsap.timeline({ onComplete: () => (playing = false) });

  // The shell shakes; the gel follows on a lag, larger and opposite, which reads as inertia.
  tl.to(orb, { keyframes: { rotation: [6, -8, 5, -3, 0], x: [9, -11, 7, -3, 0] }, duration: SHAKE, ease: 'sine.inOut' }, 0)
    .to(fluid, { keyframes: { rotation: [-8, 11, -9, 5, 0], x: [-13, 16, -11, 6, 0], y: [5, -6, 4, -2, 0] }, duration: SHAKE + 0.1, ease: 'sine.inOut' }, SLOSH_LAG)
    .to(fluid, { rotation: 1.5, x: -2, y: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, SHAKE + 0.12);

  // Bubble trails churn up through the gel during the shake.
  for (let i = 0; i < BUBBLES; i++) {
    const bub = document.createElement('span');
    bub.className = 'bub';
    const size = 4 + Math.random() * 6;
    bub.style.cssText = `width:${size}px;height:${size}px;left:${10 + Math.random() * 78}%;bottom:-14px;`;
    fluid.appendChild(bub);
    tl.fromTo(
      bub,
      { y: 0, autoAlpha: 0.9 },
      { y: -(150 + Math.random() * 90), x: (Math.random() - 0.5) * 28, autoAlpha: 0, duration: 1.0 + Math.random() * 0.9, ease: 'sine.out' },
      0.05 + Math.random() * 0.6
    );
  }

  // The answer die rises through the viscous fluid and settles face-up.
  tl.to(die, { yPercent: 0, scale: 1, autoAlpha: 1, duration: RISE_TIME, ease: 'power3.out' }, RISE_AT)
    .add(() => (answerEl.textContent = answer), 1.02)
    .fromTo(answerEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22 }, 1.04)
    .to(die, { rotation: 1.6, duration: 0.12, yoyo: true, repeat: 1, ease: 'sine.inOut' }, RISE_AT + RISE_TIME)
    // The verdict chip stamps in beneath the orb.
    .add(() => {
      verdict.textContent = answer;
      verdict.classList.remove('dim');
    }, VERDICT_AT)
    .fromTo(verdict, { scale: 0.72, autoAlpha: 0.5 }, { scale: 1, autoAlpha: 1, duration: 0.34, ease: 'back.out(2.6)' }, VERDICT_AT);
}

orb.addEventListener('click', play);
