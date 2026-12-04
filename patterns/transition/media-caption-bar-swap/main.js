/**
 * Caption bar swap. Pressing next slides the current editorial caption down out of its
 * clipped bar while the next one rises in from above; the plate crossfades underneath.
 * Previous runs the same move in reverse. A slow zoom on the figure keeps it alive
 * between swaps.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = { duration: 0.8, ease: 'power3.in' }; // the leaving caption slides down
const IN = { duration: 0.95, ease: 'power3.out', at: 0.4 }; // the arriving caption rises in
const CROSS = { duration: 1.6 }; // plate crossfade, runs the length of the swap
const DRIFT_SCALE = 1.035; // slow ambient zoom on the figure
const DRIFT_DURATION = 9;
// ---------------------------------------------------------------------------------------------

const SLIDES = [
  { src: '/assets/abstract-01.jpg', kicker: 'No. 01 — Salt flats', title: 'Dawn, before the wind', desc: 'The first plate of the series, taken twenty minutes after sunrise when the crust still held the night’s blue.' },
  { src: '/assets/abstract-02.jpg', kicker: 'No. 02 — Terraces', title: 'Rows that hold the hill', desc: 'A hundred-year-old contour, re-cut each spring. The plateau keeps its shape only while someone keeps drawing it.' },
  { src: '/assets/abstract-03.jpg', kicker: 'No. 03 — Underpass', title: 'Light through the grate', desc: 'Midday sun cut into strips by a steel grate; the pavement kept the pattern for exactly one hour.' },
  { src: '/assets/abstract-04.jpg', kicker: 'No. 04 — North room', title: 'A window, all morning', desc: 'The studio’s north window photographed on the hour. This is the ninth frame — the one where the wall gives up.' },
];

const frame = document.querySelector('[data-frame]');
const mask = document.querySelector('[data-mask]');
const num = document.querySelector('[data-num]');
const imgs = [document.querySelector('[data-img-a]'), document.querySelector('[data-img-b]')];
const pad = (n) => String(n).padStart(2, '0');

SLIDES.forEach((slide) => {
  const pre = new Image();
  pre.src = slide.src;
});

let current = 0; // index of the visible slide
let shownImg = 0; // which of the two stacked <img> elements is on screen
let busy = false;

function captionEl(slide) {
  const el = document.createElement('div');
  el.className = 'cap';
  el.innerHTML = `<p class="kick">${slide.kicker}</p><h2>${slide.title}</h2><p class="desc">${slide.desc}</p>`;
  return el;
}

mask.appendChild(captionEl(SLIDES[0]));
gsap.set(imgs[shownImg], { autoAlpha: 1 });
gsap.set(imgs[1 - shownImg], { autoAlpha: 0 });
gsap.to(frame, { scale: DRIFT_SCALE, duration: DRIFT_DURATION, yoyo: true, repeat: -1, ease: 'sine.inOut' });

function go(dir) {
  if (busy) return;
  busy = true;
  const next = (current + dir + SLIDES.length) % SLIDES.length;
  const out = mask.querySelector('.cap');
  const inn = captionEl(SLIDES[next]);
  mask.appendChild(inn);

  const from = imgs[shownImg];
  const to = imgs[1 - shownImg];
  to.src = SLIDES[next].src;

  gsap
    .timeline({
      onComplete() {
        out.remove();
        num.textContent = pad(next + 1);
        shownImg = 1 - shownImg;
        busy = false;
      },
    })
    .fromTo(inn, { yPercent: dir > 0 ? -115 : 115 }, { yPercent: 0, duration: IN.duration, ease: IN.ease }, IN.at)
    .to(out, { yPercent: dir > 0 ? 115 : -115, duration: OUT.duration, ease: OUT.ease }, 0)
    .fromTo(to, { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: CROSS.duration, ease: 'power2.inOut' }, 0)
    .to(from, { autoAlpha: 0, duration: CROSS.duration * 0.55, ease: 'power2.in' }, 0);

  current = next;
}

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1));
