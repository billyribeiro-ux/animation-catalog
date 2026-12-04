/**
 * Scramble decode matrix. A sticky intercept console holds two monospace lines
 * whose characters churn through random matrix glyphs; the scroll decides how
 * many characters have locked, and they lock strictly left to right, brightening
 * as they settle. Glyphs re-roll while the scroll is moving and stop the moment
 * it settles, so the page rests crisply at every scroll position.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CHURN_EVERY = 1 / 26; // seconds a scrambling glyph stays before it re-rolls
const GLYPHS = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789+<>%$#*=';
// ---------------------------------------------------------------------------------------------

const heads = [...document.querySelectorAll('[data-cipher]')];
const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');

// Build one span per character; spaces never scramble.
const chars = [];
heads.forEach((head) => {
  const text = head.textContent;
  head.textContent = '';
  head.setAttribute('aria-label', text);
  [...text].forEach((ch) => {
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.textContent = ch === ' ' ? ' ' : ch;
    head.appendChild(span);
    chars.push({ span, ch });
  });
});

const roll = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
let shown = -1;
let lastChurn = -1;

const render = (progress) => {
  const now = performance.now() / 1000;
  const locked = Math.round(progress * chars.length);
  const churn = now - lastChurn >= CHURN_EVERY;
  if (!churn && locked === shown) return;
  if (churn) lastChurn = now;
  shown = locked;
  chars.forEach((c, index) => {
    if (c.ch === ' ') return;
    if (index < locked) {
      c.span.className = 'lock';
      c.span.textContent = c.ch;
    } else {
      c.span.className = 'scr';
      c.span.textContent = roll();
    }
  });
  fill.style.transform = `scaleX(${progress})`;
  pct.textContent = String(Math.round(progress * 100)).padStart(3, '0');
};

render(0);

ScrollTrigger.create({
  trigger: '.intercept',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});
