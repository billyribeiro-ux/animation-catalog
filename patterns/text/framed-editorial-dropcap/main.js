/**
 * Framed editorial dropcap.
 * As the visitor scrolls, an oversized geometric serif dropcap draws its double hairline SVG
 * border frame and corner registration ticks via DrawSVGPlugin while adjacent SplitText body
 * lines fade and rise cleanly into the column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the frame draw and line reveal lag behind scroll
const INITIAL_DRAW = '18%'; // perimeter already sketched at scroll 0 so the box reads immediately
const LINE_SHIFT_Y = 18; // vertical travel in px for each fading body line
const LINE_STAGGER = 0.065; // scroll-timeline offset between consecutive body lines
// ---------------------------------------------------------------------------------------------

const outerRect = document.querySelector('[data-outer]');
const innerRect = document.querySelector('[data-inner]');
const ticks = [...document.querySelectorAll('[data-tick]')];
const dropcap = document.querySelector('[data-dropcap]');
const copyEl = document.querySelector('[data-copy]');
const pctEl = document.querySelector('[data-pct]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  if (reduced) {
    pctEl.textContent = '100%';
    return;
  }

  SplitText.create(copyEl, {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      const lines = self.lines;

      // Set starting states plainly before constructing the scrubbed timeline.
      gsap.set(outerRect, { drawSVG: `0% ${INITIAL_DRAW}` });
      gsap.set(innerRect, { drawSVG: '0% 0%' });
      gsap.set(ticks, { drawSVG: '0% 0%', opacity: 0.2 });
      gsap.set(dropcap, { opacity: 0.28, scale: 0.9 });
      gsap.set(lines, { opacity: 0.06, y: LINE_SHIFT_Y });
      if (lines[0]) gsap.set(lines[0], { opacity: 0.55, y: LINE_SHIFT_Y * 0.35 });

      const tl = gsap.timeline({
        defaults: { duration: 1, ease: 'none' },
        scrollTrigger: {
          trigger: '[data-track]',
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          onUpdate(st) {
            const drawn = Math.round(18 + st.progress * 82);
            pctEl.textContent = `${String(drawn).padStart(3, '0')}%`;
          },
        },
      });

      tl.to(outerRect, { drawSVG: '0% 100%', duration: 0.78, ease: 'power1.inOut' }, 0);
      tl.to(innerRect, { drawSVG: '0% 100%', duration: 0.76, ease: 'power1.inOut' }, 0.16);
      tl.to(ticks, { drawSVG: '0% 100%', opacity: 1, duration: 0.26, stagger: 0.05, ease: 'power2.out' }, 0.62);
      tl.to(dropcap, { opacity: 1, scale: 1, duration: 0.65, ease: 'power2.out' }, 0.04);

      const lineSpan = Math.max(0.24, 0.85 - lines.length * LINE_STAGGER);
      lines.forEach((line, idx) => {
        tl.to(
          line,
          { opacity: 1, y: 0, duration: lineSpan, ease: 'power2.out' },
          Math.min(0.75, 0.06 + idx * LINE_STAGGER),
        );
      });

      return tl;
    },
  });
});
