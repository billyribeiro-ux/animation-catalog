/**
 * Sticky-note toss. Clicking the wall throws a note in from below the frame: it arcs through
 * the air with a flutter (rotation keyed in three beats), slaps onto the wall with a
 * squash-and-stretch impact, and settles into a tilted elastic rest. Notes accumulate, so
 * the board fills as you click.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.0; // seconds the note spends in the air
const TILT = 9; // max final tilt, degrees
const DROP_PAD = 280; // px below the wall edge the note starts from
const PALETTE = ['#ffd84d', '#ff9fb2', '#9fe3c0', '#a9c8ff', '#ffc978'];
const LINES = [
  'rewind the demo tape',
  'call the frame shop',
  'water the ferns',
  'book the photo studio',
  'split the invoice',
  'rewash the screens',
  'pick up the prints',
  'ping the type foundry',
];
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');

wall.addEventListener('click', (e) => {
  const rect = wall.getBoundingClientRect();
  toss(e.clientX - rect.left, e.clientY - rect.top, rect.height);
});

function toss(x, y, wallHeight) {
  const note = document.createElement('div');
  note.className = 'note';
  note.style.left = `${Math.round(x - 75)}px`;
  note.style.top = `${Math.round(y - 58)}px`;
  note.style.setProperty('--paper-c', PALETTE[(Math.random() * PALETTE.length) | 0]);
  note.style.setProperty('--tilt', '0deg'); // gsap owns the transform from here
  note.style.visibility = 'hidden';
  note.textContent = LINES[(Math.random() * LINES.length) | 0];
  wall.appendChild(note);

  const tilt = (Math.random() * 2 - 1) * TILT;
  const drop = wallHeight - y + DROP_PAD;
  const swing = (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 150);

  gsap
    .timeline()
    .set(note, {
      autoAlpha: 1,
      x: swing * 0.7,
      y: drop,
      rotation: tilt * 3,
      scale: 0.84,
      transformOrigin: '50% 50%',
    })
    .to(note, { y: 0, duration: FLIGHT, ease: 'power1.inOut' }, 0)
    .to(note, { x: 0, duration: FLIGHT * 0.85, ease: 'power2.out' }, 0)
    .to(note, { keyframes: { rotation: [tilt * 3, -tilt * 2, tilt * 1.6] }, duration: FLIGHT, ease: 'sine.inOut' }, 0)
    .to(note, { scaleX: 1.32, scaleY: 0.64, duration: 0.1, ease: 'power3.in' })
    .to(note, { scaleX: 0.94, scaleY: 1.06, duration: 0.14, ease: 'power2.out' })
    .to(note, { scaleX: 1, scaleY: 1, rotation: tilt, duration: 0.85, ease: 'elastic.out(1.1, 0.42)' });
}
