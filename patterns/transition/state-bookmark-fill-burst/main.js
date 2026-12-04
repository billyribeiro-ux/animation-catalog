/**
 * Bookmark ink-fill. The outline bookmark floods with ink upward via an SVG clip rect, the
 * glyph does a small press bounce, and a crisp ring of micro-sparks bursts radially while
 * the fill is still travelling. Clicking again drains the ink back down. Every bookmark on
 * the page shares the behaviour; the featured card's is the first.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_TOP = 3.5; // y of the bookmark path's top edge in the 24-unit viewBox
const FILL_BOTTOM = 21; // y of its bottom edge
const FILL = 1.15; // seconds for the ink to rise
const EASE = 'power2.inOut'; // in-out so the fill is clearly mid-travel in the middle
const SPARKS = 13; // micro-sparks in the radial burst
const R0 = 13; // px from the glyph centre where sparks start
const TRAVEL = 34; // extra px they fly outward
// ---------------------------------------------------------------------------------------------

const buttons = gsap.utils.toArray('[data-bookmark]');
const savedCount = document.querySelector('[data-saved-count]');
const flag = document.querySelector('[data-flag]');
let saves = 12;

buttons.forEach((button, index) => {
  const svg = button.querySelector('svg');
  const fillRect = button.querySelector('[data-fillrect]');
  const fillPath = button.querySelector('[data-fill]');
  const clip = button.querySelector('clipPath');
  const sparks = button.querySelector('[data-sparks]');
  let saved = false;

  clip.setAttribute('id', `bm-clip-${index}`);
  fillPath.setAttribute('clip-path', `url(#bm-clip-${index})`);

  function burst() {
    const cx = button.offsetWidth / 2;
    const cy = button.offsetHeight / 2;
    for (let i = 0; i < SPARKS; i++) {
      const bar = document.createElement('i');
      sparks.appendChild(bar);
      const angle = (i / SPARKS) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const r1 = R0 + TRAVEL + Math.random() * 10;
      gsap.set(bar, {
        x: cx + Math.cos(angle) * R0 - 1.5,
        y: cy + Math.sin(angle) * R0 - 4.5,
        rotation: (angle * 180) / Math.PI + 90,
      });
      gsap.to(bar, {
        x: cx + Math.cos(angle) * r1 - 1.5,
        y: cy + Math.sin(angle) * r1 - 4.5,
        autoAlpha: 0,
        scaleY: 0.35,
        duration: 0.9 + Math.random() * 0.7,
        delay: 0.05 + Math.random() * 0.3,
        ease: 'power2.out',
        onComplete: () => bar.remove(),
      });
    }
    const halo = document.createElement('u');
    sparks.appendChild(halo);
    gsap.fromTo(halo, { scale: 0.45, autoAlpha: 0.85 }, { scale: 1.4, autoAlpha: 0, duration: 0.65, ease: 'power2.out', onComplete: () => halo.remove() });
  }

  button.addEventListener('click', () => {
    saved = !saved;
    gsap.killTweensOf(fillRect);
    if (saved) {
      button.classList.add('on');
      saves += 1;
      savedCount.textContent = saves;
      gsap.fromTo(savedCount, { scale: 0.8 }, { scale: 1, duration: 0.5, ease: 'back.out(2.5)' });
      if (flag) {
        gsap.killTweensOf(flag);
        gsap.fromTo(flag, { autoAlpha: 0, x: -8 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power2.out', delay: 0.3 });
      }
      gsap.fromTo(
        fillRect,
        { attr: { y: FILL_BOTTOM, height: 0 } },
        { attr: { y: FILL_TOP, height: FILL_BOTTOM - FILL_TOP }, duration: FILL, ease: EASE }
      );
      gsap.to(svg, { keyframes: { scale: [1, 1.16, 0.95, 1] }, duration: 0.55, ease: 'power1.out' });
      burst();
    } else {
      button.classList.remove('on');
      saves = Math.max(0, saves - 1);
      savedCount.textContent = saves;
      if (flag) {
        gsap.killTweensOf(flag);
        gsap.to(flag, { autoAlpha: 0, x: -6, duration: 0.3, ease: 'power1.in' });
      }
      gsap.to(fillRect, { attr: { y: FILL_BOTTOM, height: 0 }, duration: FILL * 0.7, ease: 'power2.in' });
    }
  });
});
