/**
 * Glyph-matrix resolve, scrubbed by scroll. Every slot of the headline shows a katakana
 * glyph; scroll progress resolves them left to right, and the glyph an unresolved slot shows
 * is a deterministic function of progress, so each scroll stop settles instantly into a
 * stable frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TEXT = 'GLYPHS RESOLVE';
const POOL = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレワヲン0123';
const GLYPH_FLICKER = 26; // how many times the matrix shimmers across the whole scroll
const LEAD = 4; // slots of runway before the first character resolves
// ---------------------------------------------------------------------------------------------

const head = document.querySelector('[data-head]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const chars = [...TEXT];
const cells = chars.map((ch) => {
  const cell = document.createElement('span');
  cell.className = 'cell';
  cell.textContent = ch === ' ' ? '' : ch;
  head.appendChild(cell);
  return cell;
});

const N = cells.length;
const at = (p, i) => p * (N + LEAD) - i; // >= 1 once slot i has resolved

function render(p) {
  const shift = Math.floor(p * GLYPH_FLICKER);
  cells.forEach((cell, i) => {
    if (chars[i] === ' ') return;
    const ready = at(p, i);
    if (ready >= 1) {
      cell.textContent = chars[i];
      cell.classList.add('on');
      cell.classList.toggle('lead', ready < 2.2);
    } else {
      cell.textContent = POOL[(i * 13 + shift * 7 + i * i) % POOL.length];
      cell.classList.remove('on', 'lead');
    }
  });
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
  gsap.set(fill, { scaleX: p });
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    render(self.progress);
  },
});

render(0);
