/**
 * Page enter stagger. Opening the monograph swaps the dark cover for the article page and
 * staggers its elements in: the kicker fades up, each headline line rises out of its own
 * clipped mask, the lede follows, the photograph unclips from the bottom edge while its
 * image settles from a slight zoom, then the two columns and the byline row arrive. Every
 * element enters through a mask or a clip so nothing simply fades. One GSAP timeline per
 * open; the cover link returns and the entrance can be replayed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINE_TIME = 0.85; // seconds one headline line takes to rise through its mask
const LINE_EASE = 'power4.out';
const FADE_TIME = 0.6; // seconds for a supporting element to arrive
const PLATE_TIME = 1.0; // seconds for the photograph to unclip
const PLATE_EASE = 'power4.inOut';
const STEP = 0.14; // seconds between successive elements
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('.cover');
const article = document.querySelector('.article');
const lines = [...article.querySelectorAll('.line-inner')];
const fades = [...article.querySelectorAll('[data-fade]')];
const plate = article.querySelector('[data-plate]');
const plateImg = plate.querySelector('img');
let busy = false;

function open() {
  if (busy) return;
  busy = true;
  article.classList.add('active');
  cover.style.display = 'none';

  // starting states are plain sets, kept out of the timeline that plays the motion
  gsap.set(lines, { yPercent: 110 });
  gsap.set(fades, { autoAlpha: 0, y: 22 });
  gsap.set(plate, { clipPath: 'inset(100% 0% 0% 0%)' });
  gsap.set(plateImg, { scale: 1.18 });

  const tl = gsap.timeline({ onComplete: () => (busy = false) });
  tl.to(lines, { yPercent: 0, duration: LINE_TIME, ease: LINE_EASE, stagger: STEP }, 0.16);
  tl.to(fades, { autoAlpha: 1, y: 0, duration: FADE_TIME, ease: 'power3.out', stagger: STEP * 1.4 }, 0.05);
  tl.to(plate, { clipPath: 'inset(0% 0% 0% 0%)', duration: PLATE_TIME, ease: PLATE_EASE }, 0.55);
  tl.to(plateImg, { scale: 1, duration: PLATE_TIME, ease: PLATE_EASE }, 0.55);
}

function close() {
  if (busy) return;
  busy = true;
  gsap.to(article, {
    autoAlpha: 0,
    duration: 0.4,
    ease: 'power2.in',
    onComplete: () => {
      article.classList.remove('active');
      gsap.set(article, { autoAlpha: 1 });
      cover.style.display = 'flex';
      busy = false;
    },
  });
}

document.querySelector('[data-open]').addEventListener('click', open);
document.querySelector('[data-close]').addEventListener('click', close);
