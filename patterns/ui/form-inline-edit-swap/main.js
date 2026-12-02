/**
 * Inline edit swap.
 *
 * Clicking the display title captures the surrounding layout with GSAP Flip, swaps the static
 * heading for a live focused input with a violet focus frame and action toolbar, and smoothly
 * reflows the brief below without any layout jump.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_DURATION = 0.44; // seconds for the display-to-input transition and layout reflow
const SWAP_EASE = 'power3.out'; // easing for Flip reflow and focus frame entrance
const APPEND_TEXT = ' — Vol. II'; // suffix typed automatically after opening if untouched
const APPEND_STEP = 0.1; // seconds per character during the live edit preview
// ---------------------------------------------------------------------------------------------

const block = document.querySelector('[data-edit-block]');
const trigger = document.querySelector('[data-editable-title]');
const displayText = document.querySelector('[data-display-text]');
const inputFrame = document.querySelector('[data-input-frame]');
const input = document.querySelector('[data-input]');
const toolbar = document.querySelector('[data-toolbar]');
const charCount = document.querySelector('[data-char-count]');
const cancelBtn = document.querySelector('[data-cancel]');
const saveBtn = document.querySelector('[data-save]');
const savedBadge = document.querySelector('[data-saved]');
const flowItems = [...document.querySelectorAll('[data-flow-item]')];

let editing = false;
let originalValue = displayText.textContent.trim();
let previewTween = null;

function updateCount() {
  charCount.textContent = `${input.value.length} / 60 chars · Enter to save`;
}

function enterEdit() {
  if (editing) return;
  editing = true;
  originalValue = displayText.textContent.trim();
  input.value = originalValue;
  updateCount();

  const state = Flip.getState(flowItems);
  block.classList.add('is-editing');
  Flip.from(state, { duration: SWAP_DURATION, ease: SWAP_EASE });

  gsap.fromTo(
    inputFrame,
    { autoAlpha: 0, y: -6, scale: 0.985 },
    { autoAlpha: 1, y: 0, scale: 1, duration: SWAP_DURATION, ease: SWAP_EASE },
  );
  gsap.fromTo(
    toolbar,
    { autoAlpha: 0, y: -8 },
    { autoAlpha: 1, y: 0, duration: SWAP_DURATION * 0.85, delay: 0.12, ease: SWAP_EASE },
  );

  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);

  // Subtle live append preview when the title has not yet been updated; manual typing stops it.
  if (!originalValue.includes(APPEND_TEXT.trim())) {
    const tracker = { n: 0 };
    previewTween = gsap.to(tracker, {
      n: APPEND_TEXT.length,
      duration: APPEND_TEXT.length * APPEND_STEP,
      delay: 0.42,
      ease: 'none',
      onUpdate() {
        const next = originalValue + APPEND_TEXT.slice(0, Math.floor(tracker.n));
        if (input.value !== next) {
          input.value = next;
          updateCount();
        }
      },
    });
  }
}

function exitEdit(commit) {
  if (!editing) return;
  if (previewTween) previewTween.kill();
  editing = false;

  const nextValue = commit && input.value.trim() ? input.value.trim() : originalValue;
  displayText.textContent = nextValue;

  const state = Flip.getState(flowItems);
  block.classList.remove('is-editing');
  Flip.from(state, { duration: SWAP_DURATION * 0.85, ease: SWAP_EASE });

  gsap.fromTo(displayText, { autoAlpha: 0, y: 4 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: SWAP_EASE });

  if (commit && nextValue !== originalValue) {
    gsap.killTweensOf(savedBadge);
    gsap.fromTo(savedBadge, { autoAlpha: 0, y: 4 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' });
    gsap.to(savedBadge, { autoAlpha: 0, duration: 0.4, delay: 1.5 });
  }
}

trigger.addEventListener('click', enterEdit);
saveBtn.addEventListener('click', () => exitEdit(true));
cancelBtn.addEventListener('click', () => exitEdit(false));

input.addEventListener('input', () => {
  if (previewTween) previewTween.kill();
  updateCount();
});

input.addEventListener('keydown', (event) => {
  if (previewTween) previewTween.kill();
  if (event.key === 'Enter') {
    event.preventDefault();
    exitEdit(true);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    exitEdit(false);
  }
});
