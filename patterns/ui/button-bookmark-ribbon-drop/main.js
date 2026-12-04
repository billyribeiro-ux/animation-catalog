/**
 * Bookmark toggle. On save the ribbon stretches downward from its top edge with an elastic
 * settle while accent ink rises from the notch to flood the shape; the outline and the label
 * warm to the accent. A second click drops the ink back out and restores the resting state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 1.6; // seconds the ink takes to fill the ribbon
const STRETCH = 1.18; // how far the ribbon stretches downward
const DROP = 0.24; // seconds of the downward stretch
const SETTLE = 0.9; // seconds of the elastic settle back
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-bookmark]');
const card = document.querySelector('[data-feature]');
const icon = btn.querySelector('[data-icon]');
const ink = document.querySelector('[data-ink]');
const outline = document.querySelector('[data-outline]');
const text = btn.querySelector('[data-text]');

const INK_TOP = 2.4; // ink rect y that covers the whole ribbon
const INK_BOTTOM = 22.5; // ink rect y that hides below the notch
const REST_INK = '#a7afba';
const SAVE_INK = '#ffb454'; // amber ink that floods the ribbon and the saved pill

let saved = false;
let busy = false;

btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  saved = !saved;
  swapText(saved ? 'Saved' : 'Save');

  if (saved) {
    gsap
      .timeline({ onComplete() { busy = false; } })
      .fromTo(
        icon,
        { scaleY: 1, y: 0, transformOrigin: '50% 0%' },
        { scaleY: STRETCH, y: 2, duration: DROP, ease: 'power2.out' }
      )
      .to(icon, { scaleY: 1, y: 0, duration: SETTLE, ease: 'elastic.out(1, 0.45)' }, DROP * 0.9)
      .to(ink, { attr: { y: INK_TOP }, duration: RISE, ease: 'power2.inOut' }, 0.05)
      .to(outline, { attr: { stroke: '#ffd9a0' }, duration: 0.5 }, 0.2)
      .to(btn, {
        backgroundColor: '#4a3a18',
        borderColor: SAVE_INK,
        color: '#ffd9a0',
        duration: 0.5,
        ease: 'power2.out',
      }, 0.15)
      .to(card, { backgroundColor: '#1e1a12', borderColor: '#46402e', duration: 0.6, ease: 'power2.out' }, 0.15);
  } else {
    gsap
      .timeline({ onComplete() { busy = false; } })
      .to(ink, { attr: { y: INK_BOTTOM }, duration: 0.7, ease: 'power2.in' }, 0)
      .to(outline, { attr: { stroke: REST_INK }, duration: 0.4 }, 0.2)
      .to(btn, { borderColor: '#333b46', color: REST_INK, duration: 0.4 }, 0.2)
      .to(card, { backgroundColor: '#171b21', borderColor: '#262c35', duration: 0.5, ease: 'power2.out' }, 0.1)
      .fromTo(
        icon,
        { scaleY: 1.1, transformOrigin: '50% 100%' },
        { scaleY: 1, duration: 0.5, ease: 'power2.out' },
        0.1
      );
  }
});

function swapText(value) {
  gsap
    .timeline()
    .to(text, {
      y: -8,
      opacity: 0,
      duration: 0.15,
      ease: 'power2.in',
      onComplete() { text.textContent = value; },
    })
    .fromTo(text, { y: 9, opacity: 0 }, { y: 0, opacity: 1, duration: 0.26, ease: 'power2.out' });
}
