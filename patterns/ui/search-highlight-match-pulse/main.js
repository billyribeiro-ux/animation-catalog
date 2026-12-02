/**
 * Search highlight match pulse.
 *
 * As the visitor types in the search field, matching substrings inside the document body are
 * wrapped in <mark class="hit"> elements and pulsed with a staggered scale and amber halo.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_SCALE = 1.14; // peak scale of each highlighted match
const PULSE_DURATION = 0.42; // seconds for the expand-and-settle pulse
const STAGGER = 0.055; // seconds between successive match pulses
const HALO_SPREAD = '0 0 0 7px rgba(232, 162, 42, 0)'; // expanded ring shadow
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-search]');
const countEl = document.querySelector('[data-count]');
const blocks = [...document.querySelectorAll('[data-docs] h2, [data-docs] p')];
const originals = blocks.map((el) => el.textContent);

let pulseTween = null;

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlight(query) {
  if (pulseTween) pulseTween.kill();
  const trimmed = query.trim();

  if (!trimmed) {
    blocks.forEach((el, i) => {
      el.textContent = originals[i];
    });
    countEl.textContent = '0 matches';
    return;
  }

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  let total = 0;

  blocks.forEach((el, i) => {
    const raw = originals[i];
    const parts = raw.split(regex);
    if (parts.length === 1) {
      el.textContent = raw;
      return;
    }
    el.innerHTML = parts
      .map((part, idx) => {
        if (idx % 2 === 1) {
          total++;
          return `<mark class="hit">${escapeHtml(part)}</mark>`;
        }
        return escapeHtml(part);
      })
      .join('');
  });

  countEl.textContent = `${total} ${total === 1 ? 'match' : 'matches'}`;

  const marks = [...document.querySelectorAll('mark.hit')];
  if (!marks.length) return;

  gsap.set(marks, { scale: 0.9, boxShadow: '0 0 0 0px rgba(232, 162, 42, 0.55)' });
  pulseTween = gsap.timeline();
  pulseTween
    .to(marks, {
      scale: PULSE_SCALE,
      backgroundColor: '#ffd24d',
      boxShadow: HALO_SPREAD,
      duration: PULSE_DURATION * 0.55,
      ease: 'power2.out',
      stagger: STAGGER,
    })
    .to(
      marks,
      {
        scale: 1,
        backgroundColor: '#ffe07d',
        duration: PULSE_DURATION * 0.65,
        ease: 'elastic.out(1, 0.55)',
        stagger: STAGGER,
      },
      PULSE_DURATION * 0.45
    );
}

input.addEventListener('input', (event) => {
  highlight(event.target.value);
});
