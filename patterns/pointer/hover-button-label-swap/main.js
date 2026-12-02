/**
 * Button label swap: each button wraps two text rows inside a single-line clipped window.
 * On hover, characters in the resting label roll upward out of the clip while the secondary
 * confirmation label rolls up into place character-by-character over a sweeping pill fill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHAR_DURATION = 0.72; // seconds for each character to roll across the clip window
const CHAR_STAGGER = 0.044; // seconds staggered between successive characters
const FILL_DURATION = 1.35; // seconds for the accent fill to sweep behind the swapped label
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

function splitToSpans(container, text) {
  container.textContent = '';
  return [...text].map((char) => {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = char === ' ' ? '\u00A0' : char;
    container.appendChild(span);
    return span;
  });
}

document.querySelectorAll('[data-swap-btn]').forEach((btn) => {
  const primaryRow = btn.querySelector('.label-primary');
  const secondaryRow = btn.querySelector('.label-secondary');
  const fill = btn.querySelector('.btn-fill');

  const primaryChars = splitToSpans(primaryRow, btn.dataset.primary || '');
  const secondaryChars = splitToSpans(secondaryRow, btn.dataset.secondary || '');

  // Ensure the clipped window is wide enough for whichever label is longer.
  const win = btn.querySelector('.label-window');
  const syncWidth = () => {
    const w = Math.max(primaryRow.scrollWidth, secondaryRow.scrollWidth);
    win.style.minWidth = `${Math.ceil(w)}px`;
  };
  document.fonts.ready.then(syncWidth);
  syncWidth();

  gsap.set(primaryChars, { yPercent: 0 });
  gsap.set(secondaryChars, { yPercent: 120 });
  gsap.set(fill, { scaleX: 0 });

  const tl = gsap.timeline({ paused: true });
  tl.to(fill, { scaleX: 1, duration: FILL_DURATION, ease: 'power2.inOut' }, 0)
    .to(primaryChars, { yPercent: -120, duration: CHAR_DURATION, stagger: CHAR_STAGGER, ease: EASE }, 0)
    .to(secondaryChars, { yPercent: 0, duration: CHAR_DURATION, stagger: CHAR_STAGGER, ease: EASE }, 0.04);

  function updatePointer(e) {
    const r = btn.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
    const y = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
    btn.style.setProperty('--mx', `${x.toFixed(1)}%`);
    btn.style.setProperty('--my', `${y.toFixed(1)}%`);
  }

  btn.addEventListener('pointerenter', (e) => {
    btn.classList.add('is-hovered');
    updatePointer(e);
    tl.timeScale(1).play();
  });

  btn.addEventListener('pointermove', updatePointer);

  btn.addEventListener('pointerleave', () => {
    btn.classList.remove('is-hovered');
    tl.timeScale(1.45).reverse();
  });
});
