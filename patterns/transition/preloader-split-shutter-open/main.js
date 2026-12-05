/**
 * Split shutter preloader. A counter climbs from 000 to 100 over a full-screen dark
 * shutter; at 100 the copy fades and the shutter splits along its horizontal seam, the
 * top half leaving upward and the bottom half downward, unveiling the hero page. A
 * marquee keeps the revealed page alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT_DURATION = 0.55; // seconds for the counter to reach 100
const COUNT_EASE = 'power2.inOut';
const HOLD = 0.1; // seconds the finished counter holds before the split
const SPLIT = 0.45; // seconds for the two halves to leave
const SPLIT_EASE = 'power4.inOut';
const TASKS = ['Preparing plate 04', 'Inking separations', 'Aligning the grid', 'Plate ready'];
const MARQUEE_SECONDS = 26;
// ---------------------------------------------------------------------------------------------

const loader = document.querySelector('[data-loader]');
const top = document.querySelector('[data-top]');
const bottom = document.querySelector('[data-bottom]');
const center = document.querySelector('[data-center]');
const countEl = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');
const sub = document.querySelector('[data-sub]');
const replay = document.querySelector('[data-replay]');
const mtrack = document.querySelector('[data-mtrack]');
const inEls = [...document.querySelectorAll('[data-in]')];
const media = document.querySelector('[data-media]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(mtrack, { xPercent: -50, duration: MARQUEE_SECONDS, ease: 'none', repeat: -1 });

let revealed = false;

function play(firstTime) {
  countEl.textContent = '000';
  sub.textContent = TASKS[0];
  replay.hidden = true;
  loader.style.visibility = 'visible';
  gsap.set(top, { yPercent: 0 });
  gsap.set(bottom, { yPercent: 0 });
  gsap.set(center, { autoAlpha: 1, y: 0 });
  gsap.set(fill, { scaleX: 0 });

  if (firstTime && !reduced) {
    gsap.set(inEls, { autoAlpha: 0, y: 34 });
    gsap.set(media, { autoAlpha: 0 });
  }

  const splitAt = COUNT_DURATION + HOLD;
  const n = { v: 0 };
  const tl = gsap.timeline();
  tl.to(n, {
    v: 100,
    duration: reduced ? 0.01 : COUNT_DURATION,
    ease: COUNT_EASE,
    onUpdate() {
      countEl.textContent = String(Math.round(n.v)).padStart(3, '0');
      gsap.set(fill, { scaleX: n.v / 100 });
      sub.textContent = TASKS[Math.min(TASKS.length - 1, Math.floor((n.v / 100) * TASKS.length))];
    },
  });
  if (reduced) {
    tl.add(() => {
      loader.style.visibility = 'hidden';
      replay.hidden = false;
    });
    return;
  }
  tl.to(center, { autoAlpha: 0, y: -26, duration: 0.25, ease: 'power2.in' }, COUNT_DURATION + 0.08)
    .to(top, { yPercent: -100.5, duration: SPLIT, ease: SPLIT_EASE }, splitAt)
    .to(bottom, { yPercent: 100.5, duration: SPLIT, ease: SPLIT_EASE }, splitAt)
    .add(() => {
      loader.style.visibility = 'hidden';
      replay.hidden = false;
    }, splitAt + SPLIT);
  if (firstTime) {
    tl.to(inEls, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.45, ease: 'power3.out' }, splitAt + 0.1)
      .to(media, { autoAlpha: 1, duration: 0.55, ease: 'power2.out' }, splitAt + 0.05);
  }
}

play(true);
replay.addEventListener('click', () => play(false));
