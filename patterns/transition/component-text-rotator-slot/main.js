/**
 * Text rotator slot: phrases roll vertically through a clipped mechanical drum window with
 * per-character stagger and subtle 3D rotation, while a paired tagline track and vertical
 * artwork reel roll in unison.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 1.65; // seconds for characters to roll out and back in
const CHAR_STAGGER = 0.045; // seconds between adjacent letters starting their roll
const ROLL_EASE = 'power3.inOut'; // vertical slot-drum easing curve
// ---------------------------------------------------------------------------------------------

const PHRASES = [
  { word: 'effortless', color: '#93c5fd' },
  { word: 'tactile', color: '#fbbf24' },
  { word: 'luminous', color: '#f9a8d4' },
  { word: 'timeless', color: '#86efac' },
];

const slotWindow = document.querySelector('[data-slot]');
const subTrack = document.querySelector('[data-sub-track]');
const reelTrack = document.querySelector('[data-reel-track]');
const counter = document.querySelector('[data-counter]');

// Build each phrase inside the clipped slot window with per-character spans.
const phraseEls = PHRASES.map((item, idx) => {
  const row = document.createElement('span');
  row.className = 'phrase';
  row.style.color = item.color;
  const chars = [...item.word].map((ch) => {
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = ch === ' ' ? '\u00a0' : ch;
    row.appendChild(span);
    return span;
  });
  slotWindow.appendChild(row);
  gsap.set(chars, {
    yPercent: idx === 0 ? 0 : 120,
    rotationX: idx === 0 ? 0 : -65,
    opacity: idx === 0 ? 1 : 0,
  });
  return { row, chars };
});

let current = 0;
let activeTl = null;

function rotateTo(nextIndex, direction = 1) {
  const target = (nextIndex + PHRASES.length) % PHRASES.length;
  if (target === current) return;

  if (activeTl) activeTl.progress(1).kill();

  const outgoing = phraseEls[current];
  const incoming = phraseEls[target];
  current = target;

  // Park non-participating phrases safely off-screen.
  phraseEls.forEach((p, idx) => {
    if (idx !== target && p !== outgoing) {
      gsap.set(p.chars, { yPercent: 120 * direction, opacity: 0, rotationX: -65 * direction });
    }
  });

  gsap.set(incoming.chars, {
    yPercent: 108 * direction,
    rotationX: -55 * direction,
    opacity: 0.15,
  });

  counter.textContent = `SLOT 0${target + 1} / 0${PHRASES.length}`;

  const tl = gsap.timeline();
  tl.to(
    outgoing.chars,
    {
      yPercent: -108 * direction,
      rotationX: 55 * direction,
      opacity: 0.15,
      duration: ROLL_DURATION * 0.78,
      stagger: CHAR_STAGGER,
      ease: ROLL_EASE,
    },
    0
  )
    .to(
      incoming.chars,
      {
        yPercent: 0,
        rotationX: 0,
        opacity: 1,
        duration: ROLL_DURATION * 0.82,
        stagger: CHAR_STAGGER,
        ease: ROLL_EASE,
      },
      0.04
    )
    .to(
      subTrack,
      {
        yPercent: -target * (100 / PHRASES.length),
        duration: ROLL_DURATION * 0.85,
        ease: ROLL_EASE,
      },
      0.06
    )
    .to(
      reelTrack,
      {
        yPercent: -target * (100 / PHRASES.length),
        duration: ROLL_DURATION,
        ease: ROLL_EASE,
      },
      0
    );

  activeTl = tl;
}

document.querySelector('[data-rotate]').addEventListener('click', () => rotateTo(current + 1, 1));
document.querySelector('[data-prev]').addEventListener('click', () => rotateTo(current - 1, -1));
