/**
 * Corrupt glyph flicker. The headline is split into per-character spans; a scheduler
 * picks a few random characters, swaps them for block-drawing glyphs and paints them in
 * the corruption colour for a few frames, then restores the original character in place.
 * Each corrupted span is pinned to its measured width, so the swap never reflows the
 * line. An integrity readout keeps ticking alongside.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CORRUPT_EVERY = [90, 340]; // ms between corruption waves, as a [min, max] range
const WAVE_SIZE = [1, 3]; // characters corrupted per wave, as a [min, max] range
const HOLD = [60, 240]; // ms a glyph stays corrupted, as a [min, max] range
const GLYPHS = ['█', '▓', '▒', '░', '▚', '▞', '▙', '▟', '▛', '▌', '▐', '▆', '▄', '▀', '│', '┤'];
const READOUT_TICK = 280; // ms between integrity readout updates
// ---------------------------------------------------------------------------------------------

const h1 = document.querySelector('[data-corrupt]');
const integrityEl = document.querySelector('[data-integrity]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = ([min, max]) => min + Math.random() * (max - min);

// Walk the headline, wrapping every visible character in a span; <br> elements pass
// through untouched and whitespace-only nodes between tags are dropped.
function split(node, out) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) {
      if (!child.textContent.trim()) {
        child.remove();
        return;
      }
      const frag = document.createDocumentFragment();
      for (const ch of child.textContent) {
        if (ch.trim() === '') {
          frag.append(' ');
        } else {
          const span = document.createElement('span');
          span.className = 'ch';
          span.textContent = ch;
          frag.append(span);
          out.push(span);
        }
      }
      child.replaceWith(frag);
    } else if (child.nodeType === 1) {
      split(child, out);
    }
  });
}

document.fonts.ready.then(() => {
  const chars = [];
  split(h1, chars);

  const flash = (span) => {
    if (span.dataset.bad) return;
    span.dataset.bad = '1';
    span.dataset.orig = span.textContent;
    span.style.width = span.getBoundingClientRect().width + 'px';
    span.classList.add('bad');
    span.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
    setTimeout(() => {
      span.textContent = span.dataset.orig;
      span.classList.remove('bad');
      span.style.width = '';
      span.removeAttribute('data-bad');
      span.removeAttribute('data-orig');
    }, rand(HOLD));
  };

  const wave = () => {
    const count = Math.round(rand(WAVE_SIZE));
    for (let i = 0; i < count; i++) {
      flash(chars[(Math.random() * chars.length) | 0]);
    }
    setTimeout(wave, rand(CORRUPT_EVERY));
  };

  if (!reduced) setTimeout(wave, 500);

  setInterval(() => {
    const value = reduced ? 100 : 96.2 + Math.random() * 3.6;
    integrityEl.textContent = 'INTEGRITY ' + value.toFixed(2) + '%';
  }, READOUT_TICK);
});
