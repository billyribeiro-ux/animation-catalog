/**
 * Word mask out: SplitText wraps each word in its own clip mask so words slide upward behind
 * razor-sharp baselines in a staggered wave before the incoming chapter rises into view.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const EXIT_DURATION = 0.54; // seconds for one word to slide behind its mask
const EXIT_STAGGER = 0.044; // seconds between departing headline words
const ENTER_DELAY = 0.56; // seconds before the incoming chapter starts rising
const ENTER_DURATION = 0.5; // seconds for incoming words to arrive
const EXIT_EASE = 'power3.in';
const ENTER_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const data = chapters.map((el) => ({
  el,
  num: el.querySelector('[data-num]'),
  titleEl: el.querySelector('.title'),
  ledeEl: el.querySelector('.lede'),
  btn: el.querySelector('button'),
  frame: el.querySelector('[data-frame]'),
  titleWords: [],
  ledeWords: [],
}));

let current = 0;
let busy = false;

const ready = document.fonts.ready.then(() => {
  data.forEach((chapter, idx) => {
    const titleSplit = SplitText.create(chapter.titleEl, { type: 'words', mask: 'words' });
    const ledeSplit = SplitText.create(chapter.ledeEl, { type: 'words', mask: 'words' });
    chapter.titleWords = titleSplit.words;
    chapter.ledeWords = ledeSplit.words;

    if (idx !== 0) {
      gsap.set(chapter.el, { autoAlpha: 0 });
    }
  });
});

async function goTo(next) {
  await ready;
  if (busy || current === next) return;
  busy = true;

  const outCh = data[current];
  const inCh = data[next];
  current = next;

  gsap.set(inCh.el, { autoAlpha: 1, pointerEvents: 'none' });
  gsap.set(inCh.titleWords, { yPercent: 118 });
  gsap.set(inCh.ledeWords, { yPercent: 118 });
  gsap.set([inCh.num, inCh.btn], { autoAlpha: 0, y: 16 });
  gsap.set(inCh.frame, { clipPath: 'inset(100% 0% 0% 0%)', autoAlpha: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outCh.el, { autoAlpha: 0, pointerEvents: 'none' });
      outCh.el.setAttribute('aria-hidden', 'true');
      gsap.set([...outCh.titleWords, ...outCh.ledeWords], { yPercent: 0 });
      gsap.set([outCh.num, outCh.btn], { autoAlpha: 1, y: 0 });
      gsap.set(outCh.frame, { clipPath: 'inset(0% 0% 0% 0%)', autoAlpha: 1 });
      inCh.el.style.pointerEvents = 'auto';
      inCh.el.setAttribute('aria-hidden', 'false');
      busy = false;
    },
  });

  // Outgoing words slide upward behind their individual masks in a visible cascade.
  tl.to(
    outCh.titleWords,
    {
      yPercent: -118,
      duration: EXIT_DURATION,
      stagger: EXIT_STAGGER,
      ease: EXIT_EASE,
    },
    0
  );
  tl.to(
    outCh.ledeWords,
    {
      yPercent: -118,
      duration: EXIT_DURATION * 0.85,
      stagger: 0.016,
      ease: EXIT_EASE,
    },
    0.06
  );
  tl.to([outCh.num, outCh.btn], { autoAlpha: 0, y: -14, duration: 0.34, ease: 'power2.in' }, 0.04);
  tl.to(
    outCh.frame,
    { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.56, ease: 'power3.inOut' },
    0.14
  );

  // Incoming chapter rises through fresh word masks.
  tl.to(
    inCh.titleWords,
    {
      yPercent: 0,
      duration: ENTER_DURATION,
      stagger: 0.032,
      ease: ENTER_EASE,
    },
    ENTER_DELAY
  );
  tl.to(
    inCh.ledeWords,
    {
      yPercent: 0,
      duration: ENTER_DURATION * 0.9,
      stagger: 0.012,
      ease: ENTER_EASE,
    },
    ENTER_DELAY + 0.06
  );
  tl.to([inCh.num, inCh.btn], { autoAlpha: 1, y: 0, duration: 0.4, ease: ENTER_EASE }, ENTER_DELAY + 0.08);
  tl.to(
    inCh.frame,
    { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.52, ease: 'power3.out' },
    ENTER_DELAY + 0.04
  );
}

triggerBtn.addEventListener('click', () => goTo(1));
backBtn.addEventListener('click', () => goTo(0));
