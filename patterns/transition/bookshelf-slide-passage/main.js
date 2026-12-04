/**
 * Bookshelf slide passage. Pulling the lantern flares the flame, the loaded shelves give a
 * quick shudder of jostled books, and the whole bookcase glides aside on its hidden rail with
 * a skew of momentum, opening the lamp-lit reading room behind it. The back control slides the
 * shelf home again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = { delay: 0.3, dur: 1.6, ease: 'power3.inOut' }; // the shelf on its rail
const SKEW = { deg: -3, half: 0.8 }; // momentum lean while it travels
const JITTER = { at: 0.05, step: 0.14, times: 3 }; // books knocked as the mechanism catches
const BLOOM = { at: 0.5, dur: 1.5 }; // passage lamp warms up as the gap opens
const SHELF_X = -110; // percent of its own width the shelf travels
// ---------------------------------------------------------------------------------------------

const shelf = document.querySelector('[data-shelf]');
const lantern = document.querySelector('[data-lantern]');
const bloom = document.querySelector('[data-bloom]');
const passage = document.querySelector('[data-passage]');

// Load the shelves: four rows of varied spines, a few leaning against their neighbours.
const PALETTE = ['#6e2f26', '#9c5a2d', '#435a3a', '#2f4858', '#7a6437', '#543a63', '#8c3b31', '#33574f', '#83502e', '#243b55'];
const rows = [...document.querySelectorAll('[data-row]')];
const books = [];
rows.forEach((row) => {
  for (let i = 0; i < 32; i++) {
    const book = document.createElement('div');
    book.className = 'book';
    const h = 58 + Math.random() * 36;
    book.style.width = `${13 + Math.random() * 30}px`;
    book.style.height = `${h}%`;
    book.style.background = PALETTE[(Math.random() * PALETTE.length) | 0];
    if (Math.random() < 0.07) {
      book.style.transform = `rotate(${-(4 + Math.random() * 5).toFixed(1)}deg)`;
      book.style.transformOrigin = 'bottom left';
      book.style.marginLeft = '-5px';
      book.style.zIndex = '1';
    }
    row.appendChild(book);
    books.push(book);
  }
});

// A few dust motes drifting in the lamp light of the passage.
for (let i = 0; i < 14; i++) {
  const m = document.createElement('i');
  m.className = 'mote';
  m.style.left = `${5 + Math.random() * 90}%`;
  m.style.top = `${10 + Math.random() * 80}%`;
  m.style.animationDelay = `${(Math.random() * 6).toFixed(2)}s`;
  m.style.animationDuration = `${(5 + Math.random() * 5).toFixed(2)}s`;
  passage.appendChild(m);
}

const tl = gsap.timeline({ paused: true });
tl.fromTo(lantern.querySelector('.glow'), { scale: 1 }, { scale: 1.45, duration: 0.35, ease: 'power2.out' }, 0);
tl.add(() => {
  books.forEach((book) => {
    gsap.fromTo(
      book,
      { x: 0, y: 0 },
      {
        x: gsap.utils.random(-2.5, 2.5),
        y: gsap.utils.random(-1.6, 1.2),
        duration: JITTER.step,
        repeat: JITTER.times,
        yoyo: true,
        ease: 'none',
      }
    );
  });
}, JITTER.at);
tl.fromTo(shelf, { xPercent: 0 }, { xPercent: SHELF_X, duration: SLIDE.dur, ease: SLIDE.ease }, SLIDE.delay);
tl.fromTo(shelf, { skewX: 0 }, { skewX: SKEW.deg, duration: SKEW.half, ease: 'power2.in' }, SLIDE.delay);
tl.to(shelf, { skewX: 0, duration: SKEW.half, ease: 'power2.out' }, SLIDE.delay + SKEW.half);
tl.fromTo(bloom, { scale: 0.85, opacity: 0.7 }, { scale: 1.12, opacity: 1, duration: BLOOM.dur, ease: 'power2.out' }, BLOOM.at);

let busy = false;
function play() {
  if (busy) return;
  busy = true;
  tl.play(0);
}
tl.eventCallback('onComplete', () => {
  busy = false;
});
tl.eventCallback('onReverseComplete', () => {
  busy = false;
  gsap.set(lantern.querySelector('.glow'), { scale: 1 });
});

lantern.addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});
