/**
 * Copy feedback. Clicking a copy button folds the front sheet of the copy icon into a check
 * while the sheet behind it shrinks away, slides the label from "Copy" to "Copied", turns the
 * button green with a small kick and sweeps a flash across the command. After a moment it
 * unfolds back to the copy icon and the idle label. The morph is a plain path tween: both
 * shapes are open polylines with the same number of points.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 0.34; // seconds for the icon to fold one way or the other
const MORPH_EASE = 'power3.inOut';
const SWAP = 0.32; // seconds for the label to slide
const POP = 1.06; // scale the button kicks to
const FLASH = 0.8; // seconds for the light band to sweep the command
const HOLD = 1; // seconds the check stays before folding back
const IDLE = { backgroundColor: '#161b23', borderColor: '#27303c', color: '#c6cdd8' };
const DONE = { backgroundColor: '#3ddc97', borderColor: '#3ddc97', color: '#0b0e13' };
// ---------------------------------------------------------------------------------------------

// The front sheet is an open polyline of five points; so is the check, with its first and
// last segments collapsed, so the top edge shrinks into the start and the left edge into the end.
const SHEET = [
  [8, 8],
  [18, 8],
  [18, 18],
  [8, 18],
  [8, 8],
];
const CHECK = [
  [5, 12.5],
  [5, 12.5],
  [10.5, 18],
  [19, 7],
  [19, 7],
];
const pathOf = (points) => `M${points.map(([x, y]) => `${x} ${y}`).join('L')}`;
const BACK = 'M16 4H7a2 2 0 0 0-2 2v11';

function copy(button) {
  if (button.dataset.busy) return; // already copied; let it settle first
  button.dataset.busy = '1';
  button.setAttribute('aria-label', 'Copied to clipboard');
  const front = button.querySelector('.copy__front');
  const back = button.querySelector('.copy__back');
  const labels = button.querySelectorAll('.copy__label span');
  const flash = button.parentElement.querySelector('.flash');

  // The clipboard is a side effect; the motion must not depend on it being allowed.
  try {
    navigator.clipboard?.writeText(button.dataset.copy)?.catch(() => {});
  } catch {}

  gsap
    .timeline({ onComplete: () => delete button.dataset.busy })
    // Copy → check
    .to(front, { attr: { d: pathOf(CHECK) }, duration: MORPH, ease: MORPH_EASE }, 0)
    .to(back, { opacity: 0, scale: 0.5, svgOrigin: '5 17', duration: MORPH * 0.7, ease: 'power2.in' }, 0)
    .to(labels, { yPercent: '-=100', duration: SWAP, ease: 'power3.out' }, 0.04)
    .to(button, { ...DONE, duration: 0.3, ease: 'power2.out' }, 0)
    .to(button, { scale: POP, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out' }, 0.08)
    .fromTo(flash, { xPercent: -100 }, { xPercent: 100, duration: FLASH, ease: 'power2.inOut' }, 0.06)
    // Hold, then check → copy
    .to(front, { attr: { d: pathOf(SHEET) }, duration: MORPH, ease: MORPH_EASE }, HOLD)
    .to(back, { opacity: 1, scale: 1, duration: MORPH * 0.7, ease: 'power2.out' }, HOLD)
    .to(labels, { yPercent: '+=100', duration: SWAP, ease: 'power3.out' }, HOLD + 0.04)
    .to(button, { ...IDLE, duration: 0.35, ease: 'power2.inOut' }, HOLD);
}

// Build the icon and the two labels inside each button; the HTML only carries its caption.
gsap.utils.toArray('[data-copy]').forEach((button) => {
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="copy__back" d="${BACK}" /><path class="copy__front" d="${pathOf(SHEET)}" /></svg><span class="copy__label"><span>${button.textContent.trim()}</span><span aria-hidden="true">Copied</span></span>`;
  gsap.set(button.querySelectorAll('.copy__label span')[1], { yPercent: 100 });
  gsap.set(button.parentElement.querySelector('.flash'), { xPercent: -100 });
  button.addEventListener('click', () => copy(button));
});
