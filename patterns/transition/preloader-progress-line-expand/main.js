/**
 * Progress line expand. A thin centre hairline fills from left to right with a percentage
 * readout; at 100% the preloader copy fades and the line itself expands vertically into a
 * full ink panel, holds a beat with the press mark, then lifts upward like a stage cloth
 * to reveal the page. A marquee keeps the revealed page alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINE_W = 280; // px width of the resting hairline
const FILL_DURATION = 2.4; // seconds for the hairline to fill
const FILL_EASE = 'power2.inOut';
const EXPAND = 0.9; // seconds for the line to grow into the full panel
const EXPAND_EASE = 'power3.inOut';
const BEAT = 0.32; // seconds the covered panel holds before lifting
const LIFT = 1.05; // seconds for the panel to lift away
const LIFT_EASE = 'power4.inOut';
const MARQUEE_SECONDS = 24;
// ---------------------------------------------------------------------------------------------

const loader = document.querySelector('[data-loader]');
const pre = document.querySelector('[data-pre]');
const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');
const panel = document.querySelector('[data-panel]');
const mark = panel.querySelector('p');
const replay = document.querySelector('[data-replay]');
const mtrack = document.querySelector('[data-mtrack]');
const inEls = [...document.querySelectorAll('[data-in]')];
const media = document.querySelector('[data-media]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(mtrack, { xPercent: -50, duration: MARQUEE_SECONDS, ease: 'none', repeat: -1 });

let revealed = false;

function play(firstTime) {
  pct.textContent = '000%';
  replay.hidden = true;
  loader.style.visibility = 'visible';
  gsap.set(fill, { scaleX: 0 });
  gsap.set(pre, { autoAlpha: 1 });
  gsap.set(panel, { width: LINE_W, height: 2 });
  gsap.set(mark, { opacity: 0 });
  gsap.set(loader, { yPercent: 0 });

  if (firstTime && !reduced) {
    gsap.set(inEls, { autoAlpha: 0, y: 34 });
    gsap.set(media, { autoAlpha: 0 });
  }

  const n = { v: 0 };
  const tl = gsap.timeline();
  tl.to(n, {
    v: 100,
    duration: reduced ? 0.01 : FILL_DURATION,
    ease: FILL_EASE,
    onUpdate() {
      pct.textContent = `${String(Math.round(n.v)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: n.v / 100 });
    },
  });
  if (reduced) {
    tl.add(() => {
      loader.style.visibility = 'hidden';
      replay.hidden = false;
    });
    return;
  }
  const expandAt = FILL_DURATION + 0.05;
  const liftAt = expandAt + EXPAND + BEAT;
  tl.to(pre, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, FILL_DURATION)
    .to(panel, { width: window.innerWidth + 40, height: window.innerHeight + 40, duration: EXPAND, ease: EXPAND_EASE }, expandAt)
    .to(mark, { opacity: 1, duration: 0.35, ease: 'power1.out' }, expandAt + EXPAND * 0.72)
    .to(mark, { opacity: 0, duration: 0.22, ease: 'power1.in' }, liftAt - 0.05)
    .to(loader, { yPercent: -101, duration: LIFT, ease: LIFT_EASE }, liftAt)
    .add(() => {
      loader.style.visibility = 'hidden';
      replay.hidden = false;
    }, liftAt + LIFT);
  if (firstTime) {
    tl.to(inEls, { autoAlpha: 1, y: 0, stagger: 0.09, duration: 0.9, ease: 'power3.out' }, liftAt + 0.18)
      .to(media, { autoAlpha: 1, duration: 1.2, ease: 'power2.out' }, liftAt + 0.12);
  }
}

play(true);
replay.addEventListener('click', () => play(false));
