/**
 * Markdown raw-to-rendered morph. Each block of a small markdown document is one line that
 * morphs in place while the page scrolls: hash marks fly off as the heading swells, asterisks
 * pop away leaving bold and italic, list dashes give way to bullets, inline code grows its
 * chip, and the link sheds its brackets and URL while its underline blooms. The whole state
 * is a pure function of the scrubbed timeline's progress, drawn in that timeline's own
 * onUpdate, so every scroll stop lands exactly where it should.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const T0 = 0.1; // timeline position where the first block starts morphing
const GAP = 0.105; // stagger between blocks
const DUR = 0.26; // duration of one block's morph on the 0-1 timeline
const SCRUB = 0.5; // seconds the typesetting lags behind the scroll
const RAW = { size: 20, lh: 38, mb: 18, color: '#6a5d43' }; // the raw mono state
// ---------------------------------------------------------------------------------------------

const SPEC = {
  h1: { size: 58, lh: 62, mb: 20, color: '#1f1708' },
  h2: { size: 28, lh: 38, mb: 16, color: '#3a2c14' },
  p: { size: 20, lh: 32, mb: 14, color: '#372c18' },
  li: { size: 19, lh: 32, mb: 12, color: '#2f291c' },
};

const stateEl = document.querySelector('[data-state]');
const pctEl = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');
const modeEl = document.querySelector('[data-mode]');
const byline = document.querySelector('[data-byline]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const pick = (el, u) => {
  el.style.opacity = (1 - u).toFixed(3);
  return u;
};

document.fonts.ready.then(() => {
  const lines = [...document.querySelectorAll('.line')];
  byline.textContent = `— ${lines.length} blocks · set in Lora & Mona Sans`;
  const blocks = lines.map((line) => ({
    line,
    kind: line.dataset.kind,
    sp: SPEC[line.dataset.kind],
    hash: [...line.querySelectorAll('.hash')],
    dash: [...line.querySelectorAll('.dash')],
    star: [...line.querySelectorAll('.star')],
    bracket: [...line.querySelectorAll('.bracket')],
    url: [...line.querySelectorAll('.url')],
    tick: [...line.querySelectorAll('.tick')],
    dot: [...line.querySelectorAll('.dot')],
    code: [...line.querySelectorAll('.code')],
    link: [...line.querySelectorAll('.link')],
  }));

  const tl = gsap.timeline({
    onUpdate() {
      const pr = tl.progress();
      fill.style.transform = `scaleX(${pr.toFixed(4)})`;
      pctEl.textContent = `${String(Math.round(pr * 100)).padStart(3, '0')}%`;
      stateEl.textContent = pr < 0.05 ? 'SOURCE' : pr < 0.9 ? 'MERGING' : 'TYPESET';
      const md = pr < 0.88 ? 'source' : 'typeset';
      if (modeEl.textContent !== md) {
        modeEl.textContent = md;
        modeEl.classList.toggle('typeset', md === 'typeset');
      }
      const bu = clamp01((pr - 0.86) / 0.1);
      byline.style.visibility = bu > 0 ? 'visible' : 'hidden';
      byline.style.opacity = bu.toFixed(3);
      byline.style.transform = `translateY(${(10 * (1 - bu)).toFixed(2)}px)`;

      blocks.forEach((tk, idx) => {
        const u = smooth(clamp01((pr - (T0 + idx * GAP)) / DUR));
        const { line, sp } = tk;
        line.classList.toggle('typed', u > 0);
        line.style.fontSize = lerp(RAW.size, sp.size, u).toFixed(2) + 'px';
        line.style.lineHeight = lerp(RAW.lh, sp.lh, u).toFixed(2) + 'px';
        line.style.marginBottom = lerp(RAW.mb, sp.mb, u).toFixed(2) + 'px';
        line.style.color = gsap.utils.interpolate(RAW.color, sp.color, u);
        if (tk.kind === 'li') line.style.paddingLeft = (1.15 * u).toFixed(3) + 'em';
        tk.hash.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `translateX(${(-26 * u).toFixed(1)}px)`;
        });
        tk.dash.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `translateX(${(-20 * u).toFixed(1)}px)`;
        });
        tk.star.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `scale(${(1 + 0.9 * u).toFixed(3)})`;
        });
        tk.bracket.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `translateX(${(-12 * u).toFixed(1)}px)`;
        });
        tk.url.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `translateX(${(14 * u).toFixed(1)}px)`;
        });
        tk.tick.forEach((el) => {
          pick(el, u);
          el.style.fontSize = (1 - u).toFixed(3) + 'em';
          el.style.transform = `scale(${(1 - 0.6 * u).toFixed(3)})`;
        });
        tk.dot.forEach((el) => {
          el.style.opacity = u.toFixed(3);
          el.style.transform = `translate(0, -50%) scale(${u.toFixed(3)})`;
        });
        tk.code.forEach((el) => {
          const cu = clamp01(u / 0.8);
          el.style.padding = `${(0.1 * cu).toFixed(3)}em ${(0.45 * cu).toFixed(3)}em`;
          el.style.borderRadius = (6 * cu).toFixed(1) + 'px';
          el.style.backgroundColor = gsap.utils.interpolate('rgba(184, 69, 26, 0)', 'rgba(184, 69, 26, 0.12)', cu);
          el.style.color = gsap.utils.interpolate(RAW.color, '#8a3a12', cu);
        });
        tk.link.forEach((el) => {
          const lu = clamp01(u / 0.9);
          el.style.color = gsap.utils.interpolate(RAW.color, '#b8451a', lu);
          el.style.backgroundSize = `${(100 * lu).toFixed(1)}% 2px`;
        });
      });
    },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  // One real 0-1 tween gives the scrubbed timeline its full duration; every visual is drawn
  // from tl.progress() in onUpdate.
  const tracker = { v: 0 };
  tl.to(tracker, { v: 1, duration: 1, ease: 'none' }, 0);
});
