/**
 * Direction-aware underlines. Each chapter in the rail owns one SVG line whose ink is
 * scrubbed by that chapter's scroll progress: a dash offset moves from fully hidden to
 * fully drawn as the chapter travels up the viewport, so scrolling down draws the ink
 * on and scrolling up draws it back off. Links colour themselves as the ink passes:
 * future chapters stay dim, the chapter being drawn turns ember, finished ones turn cream.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 78%'; // where a chapter's underline begins to draw
const END = 'top 20%'; // where it finishes drawing
const FOLLOW = 11; // per second, how hard the drawn ink chases the scroll
// ---------------------------------------------------------------------------------------------

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const links = [...document.querySelectorAll('[data-link]')];
const lines = links.map((link) => link.querySelector('line'));
const chapterOut = document.querySelector('[data-chapter]');
const pctOut = document.querySelector('[data-pct]');
const sections = [...document.querySelectorAll('[data-sec]')];

const state = sections.map(() => ({ target: 0, shown: 0 }));

sections.forEach((section, i) => {
  ScrollTrigger.create({
    trigger: section,
    start: START,
    end: END,
    onUpdate: (self) => {
      state[i].target = self.progress;
    },
    onRefresh: (self) => {
      state[i].target = self.progress;
    },
  });
});

let lastChapter = '';
let lastPct = '';

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.1, deltaMS / 1000);
  const ease = 1 - Math.exp(-dt * FOLLOW);

  let current = -1;
  state.forEach((s, i) => {
    s.shown += (s.target - s.shown) * ease;
    lines[i].setAttribute('stroke-dashoffset', (1 - s.shown).toFixed(4));
    if (s.target > 0.001) current = i;
  });

  links.forEach((link, i) => {
    const t = state[i].target;
    link.classList.toggle('seen', t >= 0.999);
    link.classList.toggle('live', t > 0.001 && t < 0.999);
  });

  const chapter = current >= 0 ? ROMAN[current] : '—';
  if (chapter !== lastChapter) {
    chapterOut.textContent = chapter;
    lastChapter = chapter;
  }
  const pct = current >= 0 ? String(Math.round(state[current].shown * 100)).padStart(2, '0') : '00';
  if (pct !== lastPct) {
    pctOut.textContent = pct;
    lastPct = pct;
  }
});
