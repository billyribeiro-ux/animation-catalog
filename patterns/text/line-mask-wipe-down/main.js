/**
 * Line mask wipe down: a multi-line headline is split into masked line tracks after fonts load,
 * then scrubbed by scroll so each line descends downward from behind the top edge of its mask.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the wipe lags behind scroll
const LINE_WINDOW = 0.32; // share of total scroll each line takes to descend
const ENTRY_Y = -114; // starting yPercent tucked above the mask edge
const EASE = 'power2.inOut'; // symmetric curve keeps mid-wipe framing balanced
const KEEP_FIRST_VISIBLE = true; // show the opening line immediately at scroll 0
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-wipe]');
const plate = document.querySelector('[data-plate]');
const fill = document.querySelector('[data-fill]');
const counter = document.querySelector('[data-counter]');
const pct = document.querySelector('[data-pct]');
const colophon = document.querySelector('[data-colophon]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pad2 = (n) => String(n).padStart(2, '0');

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'lines',
    mask: 'lines',
    autoSplit: true,
    onSplit(self) {
      const lines = self.lines;
      const total = lines.length;

      lines.forEach((line) => {
        if (line.parentElement) {
          line.parentElement.classList.add('line-slot');
        }
      });

      if (reduced) {
        gsap.set(lines, { yPercent: 0 });
        counter.textContent = `${pad2(total)} / ${pad2(total)}`;
        return null;
      }

      const startIndex = KEEP_FIRST_VISIBLE && total > 1 ? 1 : 0;
      const animated = lines.slice(startIndex);

      // Set starting positions before building the scrubbed timeline.
      gsap.set(lines, { yPercent: 0 });
      gsap.set(animated, { yPercent: ENTRY_Y });
      gsap.set(plate, { scale: 1.12, yPercent: -4 });
      gsap.set(colophon, { opacity: 0.25 });
      gsap.set(fill, { scaleX: 0 });
      counter.textContent = `${pad2(startIndex)} / ${pad2(total)}`;
      pct.textContent = '00%';

      const tl = gsap.timeline({
        defaults: { duration: 1 },
        scrollTrigger: {
          trigger: '[data-track]',
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          onUpdate(trigger) {
            const p = trigger.progress;
            gsap.set(fill, { scaleX: p });
            pct.textContent = `${pad2(Math.round(p * 100))}%`;
            const revealed = startIndex + Math.round(p * animated.length);
            counter.textContent = `${pad2(Math.min(total, revealed))} / ${pad2(total)}`;
          },
        },
      });

      const span = Math.max(0.01, 0.96 - LINE_WINDOW - 0.02);
      animated.forEach((line, index) => {
        const at =
          animated.length === 1
            ? 0.04
            : 0.02 + (index / (animated.length - 1)) * span;
        tl.to(line, { yPercent: 0, duration: LINE_WINDOW, ease: EASE }, at);
      });

      tl.to(plate, { scale: 1, yPercent: 4, duration: 1, ease: 'none' }, 0);
      tl.to(colophon, { opacity: 1, duration: 0.25, ease: 'power1.out' }, 0.72);

      return tl;
    },
  });

  if (reduced) split.revert();
});
