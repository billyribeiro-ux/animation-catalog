/**
 * Headline explode: a pinned headline is split into characters that blast outward from the
 * centre of the line as you scroll, spinning and swelling before they fade, revealing the
 * content that was waiting underneath. Scrubbed, so it runs backwards when you scroll up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the blast lags behind the scroll
const PIN_LENGTH = '200%'; // scroll distance the headline stays pinned
const REACH = 240; // px every letter travels, before its distance from the centre is added
const SPIN = 170; // degrees a letter can rotate, either way
const SCALE_MIN = 1; // smallest scale a letter ends at
const SCALE_MAX = 2.4; // largest scale a letter ends at
const BLUR = 8; // px of blur a letter gathers as it flies
const HOLD = 0.12; // fraction of the scroll the headline holds still
const BLAST = 0.56; // fraction of the scroll the blast takes
const STAGGER = 0.004; // seconds between letters, in random order
const FADE_AT = 0.6; // when the letters start to fade
const ARRIVE_AT = 0.66; // when the content underneath starts to arrive
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const headline = document.querySelector('h1');
const work = document.querySelector('.work');
const pick = gsap.utils.random;

/** Where each letter lands: straight out from the centre of the headline, farther if it
 *  already sits far from it, with a little random spread. A letter at the centre picks a
 *  direction at random. */
function burst(chars) {
  const rects = chars.map((char) => char.getBoundingClientRect());
  // The centre of the letters themselves, not of the headline's box.
  const cx = (Math.min(...rects.map((r) => r.left)) + Math.max(...rects.map((r) => r.right))) / 2;
  const cy = (Math.min(...rects.map((r) => r.top)) + Math.max(...rects.map((r) => r.bottom))) / 2;
  return rects.map((r) => {
    let dx = r.left + r.width / 2 - cx;
    let dy = r.top + r.height / 2 - cy;
    const length = Math.hypot(dx, dy);
    if (length < 1) {
      const angle = pick(0, Math.PI * 2);
      dx = Math.cos(angle);
      dy = Math.sin(angle);
    } else {
      dx /= length;
      dy /= length;
    }
    const distance = (REACH + length) * pick(0.75, 1.25);
    return {
      x: dx * distance,
      y: dy * distance * 0.8 + pick(-REACH, REACH) * 0.12,
      rotation: pick(-SPIN, SPIN),
      scale: pick(SCALE_MIN, SCALE_MAX),
    };
  });
}

if (reduced) {
  // No blast and no pin: the headline simply sits above the work.
  headline.style.gridArea = 'auto';
  work.style.gridArea = 'auto';
  document.querySelector('[data-hint]').textContent = 'Selected work';
} else {
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: stage,
      start: 'top top',
      end: `+=${PIN_LENGTH}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
    },
  });
  gsap.set(work, { autoAlpha: 0, y: 70 });

  document.fonts.ready.then(() => {
    // The timeline and its ScrollTrigger live for the whole page; only the letter tweens are
    // rebuilt when a re-split hands over new character elements.
    SplitText.create(headline, {
      type: 'chars,words',
      autoSplit: true,
      onSplit(self) {
        timeline.clear();
        const offsets = burst(self.chars);
        const distance = (key) => (index) => offsets[index][key];
        timeline
          .to(
            self.chars,
            {
              x: distance('x'),
              y: distance('y'),
              rotation: distance('rotation'),
              scale: distance('scale'),
              duration: BLAST,
              ease: 'power2.in',
              stagger: { each: STAGGER, from: 'random' },
            },
            HOLD,
          )
          .to(
            self.chars,
            {
              filter: `blur(${BLUR}px)`,
              duration: BLAST * 0.7,
              ease: 'none',
              stagger: { each: STAGGER, from: 'random' },
            },
            HOLD + BLAST * 0.3,
          )
          .to(
            self.chars,
            {
              autoAlpha: 0,
              duration: 0.18,
              ease: 'power1.in',
              stagger: { each: STAGGER, from: 'random' },
            },
            FADE_AT,
          )
          .to(work, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, ARRIVE_AT)
          .to({}, { duration: 0.04 }, ARRIVE_AT + 0.3);
        ScrollTrigger.refresh();
      },
    });
  });
}
