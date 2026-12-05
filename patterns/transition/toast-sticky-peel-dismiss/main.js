/**
 * Sticky-note peel dismiss. The notification stack is a perspective parent; dismissing a
 * toast lifts its free corner, then peels the whole note off the screen corner like a curling
 * sticky note — a 3D fold about a pivot near the pinned corner, with a shade that darkens as
 * the underside rolls over. The stack slides up to fill the gap and a fresh note arrives, so
 * the surface never empties.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 0.55; // seconds the free corner lifts before the peel
const PEEL = 1.15; // seconds the note spends peeling off the corner
const ORIGIN = '82% 118%'; // pivot near the corner the note stays pinned to
const STACK_GAP = 14; // px between notes in the stack
// ---------------------------------------------------------------------------------------------

const NOTES = [
  { title: 'Deploy finished', msg: 'spring-campaign@v42 is live on 4 regions.', time: 'now' },
  { title: 'Nadia mentioned you', msg: '“Can we ship the hero copy today?” in #launch.', time: '2m' },
  { title: 'Storage nearly full', msg: 'Assets bucket at 91% — archive old renders.', time: '21m' },
  { title: 'New comment', msg: 'Jonas approved the Q3 media plan without changes.', time: '34m' },
  { title: 'Weekly digest', msg: 'Engagement up 12% across the spring campaign.', time: '1h' },
  { title: 'Backlog groomed', msg: 'Rune moved 6 tickets into the next sprint.', time: '2h' },
];

const stack = document.querySelector('[data-stack]');
const simulateButton = document.querySelector('[data-simulate]');
let noteIndex = 0;

const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>';

function buildToast(note) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.rotate = `${(Math.random() * 2.2 - 1.1).toFixed(2)}deg`;
  toast.innerHTML = `
    <div class="toast-shade"></div>
    <div class="tape"></div>
    <div class="toast-head"><b>${note.title}</b><time>${note.time}</time></div>
    <p class="toast-msg">${note.msg}</p>
    <button class="toast-x" aria-label="Dismiss notification">${X_ICON}</button>`;
  toast.querySelector('.toast-x').addEventListener('click', () => dismiss(toast));
  return toast;
}

function addToast(note) {
  const toast = buildToast(note);
  stack.appendChild(toast);
  gsap.from(toast, { y: 36, autoAlpha: 0, duration: 0.55, ease: 'power3.out' });
}

function dismiss(toast) {
  if (toast.dataset.peeling) return;
  toast.dataset.peeling = '1';
  const shade = toast.querySelector('.toast-shade');
  const height = toast.offsetHeight;
  gsap.set(toast, { transformOrigin: ORIGIN, zIndex: 30 });

  const tl = gsap.timeline({
    onComplete: () => {
      toast.remove();
      const rest = gsap.utils.toArray('.toast', stack);
      if (rest.length) {
        gsap.from(rest, { y: height + STACK_GAP, duration: 0.55, ease: 'power3.out', stagger: 0.05 });
      }
    },
  });

  // The free corner lifts toward the reader…
  tl.to(toast, { rotationZ: -5, rotationX: -16, y: -6, scale: 1.04, duration: LIFT, ease: 'power2.out' }, 0)
    .to(shade, { autoAlpha: 0.5, duration: LIFT * 0.8, ease: 'power1.in' }, 0)
    // …then the whole note peels off the pinned corner, underside rolling over.
    .to(shade, { autoAlpha: 0.9, duration: PEEL * 0.7, ease: 'power2.in' }, LIFT)
    .to(toast, {
      rotationZ: 18,
      rotationX: -78,
      xPercent: 26,
      yPercent: -20,
      scale: 0.55,
      autoAlpha: 0,
      duration: PEEL,
      ease: 'power2.in',
    }, LIFT);
}

// Seed the stack with three notes, then keep it stocked.
NOTES.slice(0, 3).forEach((note) => {
  stack.appendChild(buildToast(note));
});
noteIndex = 3;

simulateButton.addEventListener('click', () => {
  addToast(NOTES[noteIndex % NOTES.length]);
  noteIndex += 1;
});

// A quiet heartbeat: every few seconds an unattended note gets replaced by a fresh one,
// so the dashboard keeps its ambient life without touching the stack's own motion.
gsap.delayedCall(6, () => {
  addToast(NOTES[noteIndex % NOTES.length]);
  noteIndex += 1;
});
