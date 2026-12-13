/**
 * Lipogram letter vanish. The pangram is built as character slots; each `e` keeps a
 * residual slot in the line while its glyph lifts out and floats away, so the neighbours
 * re-kern around the gap and a thin outlined ghost stays behind to mark the vacancy.
 * Scroll drives one scrubbed timeline whose duration is 1, so progress is time.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RESIDUAL = 0.3; // fraction of the e's slot the re-kerned line keeps
const FLIGHT = 0.3; // timeline time one e spends in the air
const STARTS = [0.08, 0.24, 0.34]; // scroll progress where each e begins to leave
const GONE_AT = 0.5; // share of the flight after which an e counts as paid out
const GHOST_INK = 0.7; // opacity of the outline ghost left in the vacancy
const LINES = ['The quick brown fox', 'jumps over', 'the lazy dog'];
// ---------------------------------------------------------------------------------------------

const linesBox = document.querySelector('[data-lines]');
const countEl = document.querySelector('[data-count]');
const fillEl = document.querySelector('[data-fill]');

let timeline = null;
let slots = [];

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
    timeline = null;
  }
  slots = [];
  linesBox.innerHTML = '';

  LINES.forEach((text) => {
    const line = document.createElement('div');
    line.className = 'line';
    for (const c of text) {
      if (c === ' ') {
        const sp = document.createElement('span');
        sp.className = 'sp';
        line.appendChild(sp);
      } else if (c === 'e') {
        const ch = document.createElement('span');
        ch.className = 'ch is-e';
        const glyph = document.createElement('span');
        glyph.className = 'glyph';
        glyph.textContent = c;
        ch.appendChild(glyph);
        line.appendChild(ch);
        slots.push({ ch, glyph, line, ghost: null, w: 0 });
      } else {
        const ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = c;
        line.appendChild(ch);
      }
    }
    linesBox.appendChild(line);
  });

  // Fonts are ready, so glyph boxes can be measured; each e gets a ghost parked in its slot.
  slots.forEach((s) => {
    const lineRect = s.line.getBoundingClientRect();
    const glyphRect = s.glyph.getBoundingClientRect();
    s.w = glyphRect.width;
    const ghost = document.createElement('span');
    ghost.className = 'ghost';
    ghost.textContent = 'e';
    ghost.style.left = `${glyphRect.left - lineRect.left}px`;
    ghost.style.top = `${glyphRect.top - lineRect.top}px`;
    s.line.appendChild(ghost);
    s.ghost = ghost;
    gsap.set(s.ch, { width: s.w });
  });

  timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      onUpdate(self) {
        let left = 0;
        slots.forEach((s, i) => {
          if (self.progress < STARTS[i] + FLIGHT * GONE_AT) left += 1;
        });
        countEl.textContent = String(left);
        gsap.set(fillEl, { scaleX: slots.length ? left / slots.length : 0 });
      },
    },
  });

  slots.forEach((s, i) => {
    const t = STARTS[i];
    const dir = i % 2 === 0 ? 1 : -1;
    timeline
      .to(
        s.glyph,
        {
          y: -(110 + i * 26),
          x: dir * (80 + i * 18),
          rotation: dir * (30 + i * 8),
          scale: 0.55,
          ease: 'power1.in',
          duration: FLIGHT,
        },
        t
      )
      .to(
        s.glyph,
        { autoAlpha: 0, ease: 'power1.in', duration: FLIGHT * 0.5 },
        t + FLIGHT * 0.48
      )
      .to(
        s.ch,
        { width: s.w * RESIDUAL, ease: 'power2.inOut', duration: FLIGHT * 0.7 },
        t + FLIGHT * 0.2
      )
      .fromTo(
        s.ghost,
        { autoAlpha: 0 },
        { autoAlpha: GHOST_INK, ease: 'power1.out', duration: 0.12 },
        t + FLIGHT * 0.35
      );
  });

  // hold the e-less line for the rest of the scroll, so STARTS read as scroll fractions
  const tail = STARTS[STARTS.length - 1] + FLIGHT;
  timeline.to({ v: 0 }, { v: 1, duration: Math.max(1 - tail, 0), ease: 'none' }, tail);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.fonts.ready.then(() => {
  build();
  if (reduced && timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
    timeline = null;
  }
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(build, 200);
});
