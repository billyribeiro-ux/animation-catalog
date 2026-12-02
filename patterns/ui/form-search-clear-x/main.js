/**
 * Search field clear button.
 *
 * When a query enters the search bar, the keyboard shortcut badge slips away and a pill clear
 * button springs in while its X glyph rotates into place. Clicking the clear button reverses
 * the motion, resets the input, and restores the full component directory.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.42; // seconds for the clear button to spring into view
const EXIT_DURATION = 0.26; // seconds for the clear button to spin out
const ENTER_EASE = 'back.out(2.2)'; // overshoot curve when the button appears
const SAMPLE_QUERY = 'overlay'; // query typed when clicking the empty field
const CHAR_INTERVAL = 0.14; // seconds per typed character in the sample search
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-search-box]');
const input = document.querySelector('[data-search-input]');
const kbd = document.querySelector('[data-kbd]');
const clearBtn = document.querySelector('[data-clear-btn]');
const xIcon = document.querySelector('[data-x-icon]');
const status = document.querySelector('[data-status]');
const items = [...document.querySelectorAll('[data-item]')];
const chips = [...document.querySelectorAll('[data-quick]')];

let clearShown = false;
let typeTween = null;

gsap.set(clearBtn, { autoAlpha: 0, scale: 0.55, x: 10 });
gsap.set(xIcon, { rotate: -90 });

function showClear() {
  if (clearShown) return;
  clearShown = true;
  gsap.killTweensOf([kbd, clearBtn, xIcon]);
  gsap.to(kbd, { autoAlpha: 0, scale: 0.78, x: -8, duration: 0.22, ease: 'power2.in' });
  gsap.to(clearBtn, { autoAlpha: 1, scale: 1, x: 0, duration: ENTER_DURATION, ease: ENTER_EASE });
  gsap.to(xIcon, { rotate: 0, duration: ENTER_DURATION + 0.08, ease: 'power3.out' });
}

function hideClear() {
  if (!clearShown) return;
  clearShown = false;
  gsap.killTweensOf([kbd, clearBtn, xIcon]);
  gsap.to(clearBtn, { autoAlpha: 0, scale: 0.55, x: 10, duration: EXIT_DURATION, ease: 'power2.in' });
  gsap.to(xIcon, { rotate: 90, duration: EXIT_DURATION, ease: 'power2.in' });
  gsap.to(kbd, { autoAlpha: 1, scale: 1, x: 0, duration: 0.3, delay: 0.08, ease: 'power2.out' });
}

function filterGrid(query) {
  const q = query.trim().toLowerCase();
  box.classList.toggle('is-active', q.length > 0 || document.activeElement === input);
  if (!q) {
    hideClear();
    items.forEach((el) => el.classList.remove('is-dim', 'is-match'));
    status.textContent = `Showing all ${items.length} featured primitives`;
    return;
  }
  showClear();
  let matches = 0;
  items.forEach((el) => {
    const ok = el.dataset.item.includes(q) || el.textContent.toLowerCase().includes(q);
    el.classList.toggle('is-match', ok);
    el.classList.toggle('is-dim', !ok);
    if (ok) matches++;
  });
  status.textContent = `${matches} ${matches === 1 ? 'match' : 'matches'} for "${query}"`;
}

function typeQuery(word) {
  if (typeTween) typeTween.kill();
  const state = { chars: 0 };
  input.focus();
  typeTween = gsap.to(state, {
    chars: word.length,
    duration: word.length * CHAR_INTERVAL,
    ease: 'none',
    onUpdate() {
      const next = word.slice(0, Math.max(1, Math.ceil(state.chars)));
      if (input.value !== next) {
        input.value = next;
        filterGrid(next);
      }
    },
  });
}

input.addEventListener('click', () => {
  if (!input.value.trim()) typeQuery(SAMPLE_QUERY);
});

input.addEventListener('input', () => {
  if (typeTween) typeTween.kill();
  filterGrid(input.value);
});

input.addEventListener('focus', () => box.classList.add('is-active'));
input.addEventListener('blur', () => {
  if (!input.value.trim()) box.classList.remove('is-active');
});

clearBtn.addEventListener('click', () => {
  if (typeTween) typeTween.kill();
  input.value = '';
  filterGrid('');
  input.focus();
});

chips.forEach((chip) => {
  chip.addEventListener('click', () => typeQuery(chip.dataset.quick));
});
