/**
 * Word skew settle: the headline is split into words after the fonts are ready. Each word
 * rises from below, tilted by a vertical skew, and straightens as it lands in place.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for a word to rise into place
const STAGGER = 0.09; // seconds between words
const RISE = 90; // percent of the word's height it starts below its resting position
const SKEW = 8; // degrees of vertical skew on arrival; it resolves slightly after the rise
const FROM = 'start'; // stagger origin: 'start', 'center', 'edges' or 'random'
const FOLLOW_AT = 0.6; // seconds before the headline finishes that the copy starts to fade in
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('.title');
const follow = gsap.utils.toArray('.follow');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const { words } = SplitText.create(title, { type: 'words' });
  if (reduced) {
    title.style.visibility = 'visible';
    gsap.set(follow, { opacity: 1 });
    return;
  }
  const stagger = { each: STAGGER, from: FROM };
  const tl = gsap.timeline();
  tl.from(words, { yPercent: RISE, duration: DURATION, ease: 'power4.out', stagger }, 0)
    .from(words, { skewY: SKEW, duration: DURATION * 1.15, ease: 'power3.out', stagger }, 0)
    .from(words, { opacity: 0, duration: 0.45, ease: 'power1.out', stagger }, 0);
  // The headline stays hidden until the split exists, so nothing flashes before the first frame.
  title.style.visibility = 'visible';
  gsap.fromTo(
    follow,
    { y: 24, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', stagger: 0.12, delay: Math.max(0, tl.duration() - FOLLOW_AT) },
  );
});
