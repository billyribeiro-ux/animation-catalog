/**
 * Cinematic character scroll. A pinned stage cycles through chapters: each title and
 * subtitle is split into characters that sweep in from the left, hold in place, then sweep
 * out to the right while the next chapter arrives. One scrubbed timeline drives every
 * chapter, so scroll progress always maps to a single moment across all of them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_LENGTH = '+=320%'; // how long the stage stays pinned, in viewport heights
const HOLD = 0.16; // share of the timeline a chapter rests, fully assembled
const TRAVEL_IN = 0.62; // how far characters travel to enter, as a fraction of the stage width
const TRAVEL_OUT = 1.05; // how far characters travel to leave
const STAGGER_TITLE = 0.012; // timeline time between neighbouring title characters on the way in
const STAGGER_TITLE_OUT = 0.008; // the same on the way out; shorter, so the tail clears before the next title arrives
const STAGGER_SUB = 0.002; // timeline time between neighbouring subtitle characters
const EASE_IN = 'power3.out';
const EASE_OUT = 'power2.in';
const SCRUB = 1; // seconds the characters lag behind the scroll
const ZOOM = 1.06; // starting scale of each picture; it settles to 1 while the chapter holds
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-reel]');
const cards = gsap.utils.toArray('[data-card]');
const copies = gsap.utils.toArray('[data-copy]');
const readout = document.querySelector('[data-index]');
const setFill = gsap.quickSetter('[data-fill]', 'scaleX');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The timeline is one unit long. Every chapter holds for HOLD and the gaps between the
// holds are the transitions, so with three chapters: 3 × 0.16 + 2 × 0.26 = 1.
const count = cards.length;
const TRANSITION = (1 - count * HOLD) / (count - 1);
const enterAt = (index) => index * (HOLD + TRANSITION); // when a chapter is fully in place
const exitAt = (index) => HOLD + index * (HOLD + TRANSITION); // when it starts to leave

document.fonts.ready.then(() => {
  const chapters = copies.map((copy) => ({
    eyebrow: copy.querySelector('.eyebrow'),
    title: SplitText.create(copy.querySelector('[data-title]'), { type: 'chars,words' }).chars,
    sub: SplitText.create(copy.querySelector('[data-sub]'), { type: 'chars,words', aria: 'none' }).chars,
  }));

  // Without motion the chapters become ordinary full-height slides that scroll by.
  if (reduced) {
    stage.classList.add('is-static');
    copies.forEach((copy, index) => cards[index].append(copy));
    return;
  }

  const width = () => stage.clientWidth;
  const T = TRANSITION;

  // Chapters that have not arrived yet wait off to the left, behind a transparent picture.
  function park(progress) {
    chapters.forEach((chapter, index) => {
      if (enterAt(index) <= progress) return;
      gsap.set([...chapter.title, ...chapter.sub], { x: -TRAVEL_IN * width() });
      gsap.set(chapter.eyebrow, { x: -24, autoAlpha: 0 });
      gsap.set(cards[index], { autoAlpha: 0 });
    });
  }

  const timeline = gsap.timeline({ defaults: { ease: 'none' } });

  chapters.forEach((chapter, index) => {
    const first = index === 0;
    const last = index === count - 1;
    const out = exitAt(index);
    const born = first ? 0 : enterAt(index) - T;

    // The picture settles slowly for as long as its chapter is on screen.
    timeline.fromTo(cards[index], { scale: ZOOM }, { scale: 1, duration: (last ? 1 : out + T) - born }, born);

    if (!first) {
      // This chapter's entrance shares the previous chapter's exit.
      timeline
        .fromTo(cards[index], { autoAlpha: 0 }, { autoAlpha: 1, duration: T * 0.6, immediateRender: false }, born + T * 0.3)
        .fromTo(chapter.title, { x: () => -TRAVEL_IN * width() }, { x: 0, duration: T * 0.62, ease: EASE_IN, stagger: -STAGGER_TITLE, immediateRender: false }, born + T * 0.3)
        .fromTo(chapter.sub, { x: () => -TRAVEL_IN * width() }, { x: 0, duration: T * 0.5, ease: EASE_IN, stagger: -STAGGER_SUB, immediateRender: false }, born + T * 0.4)
        .fromTo(chapter.eyebrow, { x: -24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: T * 0.2, ease: 'power2.out', immediateRender: false }, born + T * 0.72);
    }

    if (!last) {
      timeline
        .fromTo(chapter.eyebrow, { x: 0, autoAlpha: 1 }, { x: 32, autoAlpha: 0, duration: T * 0.1, ease: 'power1.in', immediateRender: false }, out)
        .fromTo(chapter.title, { x: 0 }, { x: () => TRAVEL_OUT * width(), duration: T * 0.62, ease: EASE_OUT, stagger: -STAGGER_TITLE_OUT, immediateRender: false }, out)
        .fromTo(chapter.sub, { x: 0 }, { x: () => TRAVEL_OUT * width(), duration: T * 0.6, ease: EASE_OUT, stagger: -STAGGER_SUB, immediateRender: false }, out + T * 0.02);
    }
  });

  ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: SCROLL_LENGTH,
    pin: true,
    anticipatePin: 1,
    scrub: SCRUB,
    animation: timeline,
    invalidateOnRefresh: true,
    onRefresh: (self) => park(self.progress),
    onUpdate(self) {
      setFill(self.progress);
      const current = gsap.utils.clamp(0, count - 1, Math.floor((self.progress - HOLD) / (HOLD + TRANSITION)) + 1);
      const label = String(current + 1).padStart(2, '0');
      if (readout.textContent !== label) readout.textContent = label;
    },
  });

  park(0);
});
