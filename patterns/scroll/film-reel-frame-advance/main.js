/**
 * Film Reel Frame Advance.
 * Scrubs a pinned 16mm film strip sprocket-by-sprocket through a projection gate on scroll,
 * applying subtle organic gate weave and updating crisp frame numbers.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the film strip lags behind scroll
const WEAVE_PX = 2.4; // subtle horizontal gate weave amplitude in pixels
const FRAMES = [
  { img: '/assets/abstract-01.jpg', title: 'Reel 01 — Dawn Haze' },
  { img: '/assets/abstract-02.jpg', title: 'Reel 02 — Arc Study' },
  { img: '/assets/abstract-03.jpg', title: 'Reel 03 — Signal Bars' },
  { img: '/assets/abstract-04.jpg', title: 'Reel 04 — Halftone Grid' },
  { img: '/assets/abstract-05.jpg', title: 'Reel 05 — Red Dunes' },
  { img: '/assets/abstract-06.jpg', title: 'Reel 06 — Tape Glitch' },
];
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const frameNumEl = document.querySelector('[data-frame-num]');
const frameTitleEl = document.querySelector('[data-frame-title]');
const weaveEl = document.querySelector('[data-weave]');

const sprocketCol = () =>
  `<div class="sprockets">${'<span class="sprocket"></span>'.repeat(5)}</div>`;

FRAMES.forEach((f, idx) => {
  const el = document.createElement('div');
  el.className = 'film-frame';
  el.innerHTML = `
    ${sprocketCol()}
    <div class="frame-window">
      <img src="${f.img}" alt="" />
      <span class="frame-tag">FR ${String(idx + 1).padStart(3, '0')} · 16MM</span>
    </div>
    ${sprocketCol()}
  `;
  strip.appendChild(el);
});

const state = { progress: 0 };

function render(p) {
  const vh = window.innerHeight;
  const frameH = vh * 0.44;
  const pitch = vh * 0.47;
  const maxTravel = (FRAMES.length - 1) * pitch;
  const y = -frameH / 2 - p * maxTravel;
  const weaveX = Math.sin(p * Math.PI * 18) * WEAVE_PX;

  gsap.set(strip, { y, x: weaveX });

  const idx = Math.min(FRAMES.length - 1, Math.round(p * (FRAMES.length - 1)));
  frameNumEl.textContent = `FR ${String(idx + 1).padStart(3, '0')} / ${String(FRAMES.length).padStart(3, '0')}`;
  frameTitleEl.textContent = FRAMES[idx].title;
  weaveEl.textContent = `${weaveX >= 0 ? '+' : ''}${weaveX.toFixed(1)}px`;
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});

window.addEventListener('resize', () => render(state.progress));
