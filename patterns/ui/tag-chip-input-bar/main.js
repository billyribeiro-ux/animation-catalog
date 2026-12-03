/**
 * Multi-tag filter input bar that springs removable chips into place with GSAP Flip
 * layout reflow and live template-grid highlighting.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_TAGS = ['editorial', 'ui-kit']; // chips pre-populated on load
const CHIP_ENTER_DURATION = 0.42; // seconds for a new chip to spring into place
const REFLOW_DURATION = 0.46; // seconds for Flip to reflow surrounding chips and input
const CHIP_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const input = document.querySelector('#tag-input');
const summary = document.querySelector('[data-summary]');
const grid = document.querySelector('[data-grid]');
const cards = [...grid.querySelectorAll('.asset-card')];
const suggestions = [...document.querySelectorAll('[data-add]')];

const activeTags = [];
let colorCursor = 0;

function updateGrid() {
  const state = Flip.getState(cards);
  let matchedCount = 0;

  const sorted = [...cards].sort((a, b) => {
    const aTags = a.dataset.tags.split(',');
    const bTags = b.dataset.tags.split(',');
    const aHits = activeTags.filter((t) => aTags.includes(t)).length;
    const bHits = activeTags.filter((t) => bTags.includes(t)).length;
    return bHits - aHits;
  });

  sorted.forEach((card) => {
    const cardTags = card.dataset.tags.split(',');
    const hits = activeTags.filter((t) => cardTags.includes(t));
    const isHit = activeTags.length === 0 || hits.length > 0;
    if (isHit) matchedCount++;
    card.classList.toggle('is-matched', hits.length >= Math.min(2, activeTags.length) && activeTags.length > 0);
    card.classList.toggle('is-dimmed', !isHit);
    card.querySelectorAll('.mini-tag').forEach((pill) => {
      pill.classList.toggle('is-hit', activeTags.includes(pill.textContent.trim()));
    });
    grid.appendChild(card);
  });

  Flip.from(state, { duration: REFLOW_DURATION, ease: 'power3.out', absolute: false });
  summary.textContent = `${activeTags.length} active ${activeTags.length === 1 ? 'tag' : 'tags'} · ${matchedCount} matching`;
}

function addTag(raw, animate = true) {
  const label = raw.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
  if (!label || activeTags.includes(label)) return;

  const existingChips = [...bar.querySelectorAll('.chip')];
  const state = animate && existingChips.length ? Flip.getState(existingChips) : null;
  activeTags.push(label);

  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.dataset.chip = label;
  const color = CHIP_COLORS[colorCursor++ % CHIP_COLORS.length];
  chip.innerHTML = `<span class="chip-dot" style="background:${color}"></span><span>${label}</span><button type="button" class="chip-remove" aria-label="Remove ${label}">&times;</button>`;

  chip.querySelector('.chip-remove').addEventListener('click', () => removeTag(label));
  bar.insertBefore(chip, input);

  if (animate) {
    if (state) Flip.from(state, { duration: REFLOW_DURATION, ease: 'power3.out' });
    gsap.fromTo(
      chip,
      { scale: 0.65, opacity: 0, y: 6 },
      { scale: 1, opacity: 1, y: 0, duration: CHIP_ENTER_DURATION, ease: 'back.out(2.4)' }
    );
  }
  updateGrid();
}

function removeTag(label) {
  const index = activeTags.indexOf(label);
  if (index === -1) return;
  const chip = bar.querySelector(`[data-chip="${label}"]`);
  if (!chip) return;
  activeTags.splice(index, 1);

  gsap.to(chip, {
    scale: 0.6,
    opacity: 0,
    duration: 0.2,
    ease: 'power2.in',
    onComplete: () => {
      const remaining = [...bar.querySelectorAll('.chip')].filter((el) => el !== chip);
      const state = remaining.length ? Flip.getState(remaining) : null;
      chip.remove();
      if (state) Flip.from(state, { duration: REFLOW_DURATION, ease: 'power3.out' });
      updateGrid();
    },
  });
}

input.addEventListener('input', () => {
  if (input.value.includes(',')) {
    const parts = input.value.split(',');
    const remainder = parts.pop();
    parts.forEach((part) => addTag(part, true));
    input.value = remainder.trimStart();
  }
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    if (input.value.trim()) {
      addTag(input.value, true);
      input.value = '';
    }
  } else if (event.key === 'Backspace' && !input.value && activeTags.length > 0) {
    removeTag(activeTags[activeTags.length - 1]);
  }
});

suggestions.forEach((btn) => {
  btn.addEventListener('click', () => addTag(btn.dataset.add, true));
});

INITIAL_TAGS.forEach((tag) => addTag(tag, false));
