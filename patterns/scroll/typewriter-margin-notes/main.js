/**
 * Typewriter Margin Notes: an editorial essay scrolls in normal document flow while
 * synchronized margin footnotes glide into alignment with the active passage, sweeping
 * an inline highlight across the referenced clause and typing the active note cleanly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the margin rail lags behind scroll progress
const NOTE_SPACING = 136; // vertical px separation between stacked margin cards
const FOCUS_Y = 148; // vertical px anchor inside the sticky stage for the active note
const INACTIVE_OPACITY = 0.24; // opacity of non-active margin cards
const TYPE_SPEED = 0.72; // portion of a passage's scroll segment spent typing its note
// ---------------------------------------------------------------------------------------------

const passages = [...document.querySelectorAll('[data-passage]')];
const notes = [...document.querySelectorAll('[data-note]')];
const statusEl = document.querySelector('[data-status]');
const folioEl = document.querySelector('[data-folio]');
const progressFill = document.querySelector('[data-progress]');
const pctEl = document.querySelector('[data-pct]');

const state = { position: 0 };
const count = passages.length;

function render(pos) {
  const activeIndex = Math.max(0, Math.min(count - 1, Math.round(pos)));
  const norm = pos / (count - 1);

  statusEl.textContent = `NOTE ${String(activeIndex + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  folioEl.textContent = notes[activeIndex].dataset.folioId;
  pctEl.textContent = `${String(Math.round(norm * 100)).padStart(2, '0')}%`;
  gsap.set(progressFill, { scaleX: norm });

  passages.forEach((passage, i) => {
    passage.classList.toggle('is-active', i === activeIndex);
  });

  notes.forEach((note, i) => {
    const delta = i - pos;
    const isActive = i === activeIndex;
    const y = FOCUS_Y + delta * NOTE_SPACING;
    const dist = Math.abs(delta);
    const opacity = isActive ? 1 : Math.max(0.08, INACTIVE_OPACITY - (dist - 1) * 0.08);
    const scale = isActive ? 1 : Math.max(0.92, 0.96 - dist * 0.015);
    const x = isActive ? 0 : 12;

    note.classList.toggle('is-active', isActive);
    gsap.set(note, { y, x, scale, opacity });

    const fullText = note.dataset.text;
    const typedEl = note.querySelector('[data-typed]');
    // Reveal full text for past/settled active notes and typewriter-scrub on approach
    const approach = gsap.utils.clamp(0, 1, (pos - (i - 0.55)) / TYPE_SPEED);
    const chars = i === 0 ? fullText.length : Math.max(12, Math.round(approach * fullText.length));
    typedEl.textContent = fullText.slice(0, chars);
  });
}

// Paint initial active state immediately before scroll
render(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  state,
  {
    position: count - 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(state.position);
    },
  },
  0,
);
