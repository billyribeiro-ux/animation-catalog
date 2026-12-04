/**
 * Slide tray advance. The room is dark and the current page is whatever the lamp is
 * projecting. Pressing the remote clicks the carousel tray one slot forward, the next
 * slide drops into the gate above the lens, the lamp flashes and that slide is projected
 * full-screen as the new page. Positions are computed from the tray geometry so the drop
 * lands exactly in the gate; consumed slides are recycled to the right end of the tray.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLOT = 98;        // px between tray slots
const TRAY_RISE = 240;  // px of the tray above the projector base
const GROW_TIME = 1.05; // seconds for the projection to fill the screen
// ---------------------------------------------------------------------------------------------

const VIEWS = [
  { img: 'abstract-02', cap: '&ldquo;Tuscany Light&rdquo;, 1978' },
  { img: 'abstract-08', cap: '&ldquo;Blue Hour, Coast&rdquo;, 1981' },
  { img: 'abstract-01', cap: '&ldquo;Mesh Study No. 4&rdquo;, 1969' },
  { img: 'abstract-06', cap: '&ldquo;Dunes, Late Film&rdquo;, 1974' },
  { img: 'abstract-03', cap: '&ldquo;Circles in a Room&rdquo;, 1983' },
];
const SLIDE_W = 88;
const SLIDE_H = 58;
const SLOT0_LEFT = 6;

const tray = document.querySelector('[data-tray]');
const cone = document.querySelector('[data-cone]');
const flasho = document.querySelector('[data-flasho]');
const remote = document.querySelector('[data-remote]');
const counter = document.querySelector('[data-counter]');
let curProj = document.querySelector('[data-proj-cur]');
let nextProj = document.querySelector('[data-proj-next]');

const vw = () => window.innerWidth;
const vh = () => window.innerHeight;
const trayLeft = () => vw() / 2 - 250;

// Build the five tray slides, one per view.
const slides = VIEWS.map((v, i) => {
  const el = document.createElement('div');
  el.className = 'slide';
  el.style.left = (SLOT0_LEFT + i * SLOT) + 'px';
  el.innerHTML = `<div class="s-img" style="background-image:url('/assets/${v.img}.jpg')"></div>`;
  tray.appendChild(el);
  return el;
});
const offs = VIEWS.map(() => 0); // per-slide tray offset, px

let clicks = 0;
let playing = false;
const lensOrigin = () => `50% ${(((1 - (vh() * 0.07 + 30) / vh()) * 100)).toFixed(1)}%`;

remote.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  clicks += 1;

  const chosenIdx = (clicks + 2) % 5;               // slide arriving at the centre slot
  const viewIdx = chosenIdx;                        // the view it carries
  for (let i = 0; i < offs.length; i++) offs[i] -= SLOT;

  // Where the chosen slide ends up after the tray advance, and the gate it must reach.
  const curX = trayLeft() + SLOT0_LEFT + chosenIdx * SLOT + offs[chosenIdx] + SLIDE_W / 2;
  const dx = vw() / 2 - curX;
  const dy = TRAY_RISE + 4 + SLIDE_H / 2 - (vh() * 0.07 + 96 + 31);

  nextProj.innerHTML =
    `<div class="proj-img" style="background-image:url('/assets/${VIEWS[viewIdx].img}.jpg')"></div>` +
    `<p class="proj-cap"><span>Slide ${String(viewIdx + 1).padStart(2, '0')} &mdash; ${VIEWS[viewIdx].cap}</span></p>`;
  gsap.set(nextProj, { scale: 0.05, autoAlpha: 0, transformOrigin: lensOrigin() });
  counter.textContent = `Slide ${String(viewIdx + 1).padStart(2, '0')} / 05`;

  const chosen = slides[chosenIdx];
  const tl = gsap.timeline({
    onComplete: () => {
      // Recycle the consumed slide to the right end of the tray and swap the layers.
      offs[chosenIdx] = Math.max(...offs) + SLOT;
      gsap.set(chosen, { x: offs[chosenIdx], y: 0, scale: 1, autoAlpha: 1 });
      slides.forEach((el, i) => {
        el.style.opacity = SLOT0_LEFT + i * SLOT + offs[i] < -130 ? 0 : 1;
      });
      const old = curProj;
      curProj = nextProj;
      nextProj = old;
      playing = false;
    },
  });

  slides.forEach((el, i) => {
    const left = SLOT0_LEFT + i * SLOT + offs[i];
    tl.to(el, { x: offs[i], autoAlpha: left < -130 ? 0 : 1, duration: 0.42, ease: 'power2.inOut' }, 0);
  });
  tl
    .to(chosen, { x: `+=${dx}`, y: dy, duration: 0.34, ease: 'power1.in' }, 0.44)
    .to(chosen, { scaleY: 0.92, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.out' }, 0.78)
    .to(cone, { opacity: 0.85, duration: 0.1, ease: 'power1.in' }, 0.92)
    .to(cone, { opacity: 0.32, duration: 0.45, ease: 'power1.out' }, 1.02)
    .to(flasho, { opacity: 0.5, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.in' }, 0.94)
    .to(nextProj, { autoAlpha: 1, duration: 0.12, ease: 'none' }, 0.98)
    .fromTo(nextProj, { scale: 0.05 }, { scale: 1, duration: GROW_TIME, ease: 'power2.inOut' }, 0.98)
    .fromTo(nextProj, { filter: 'brightness(2.2)' }, { filter: 'brightness(1)', duration: 0.8, ease: 'power1.out' }, 0.98)
    .to(curProj, { autoAlpha: 0, duration: 0.45, ease: 'none' }, 1.25)
    .to(chosen, { y: '+=30', scale: 0.6, autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, 1.35);
});
