/**
 * Film Strip: a horizontal 35mm celluloid strip with sprocket rails and edge codes advances
 * horizontally as the visitor scrolls vertically, with subtle counter-parallax inside each
 * frame aperture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the film strip lags behind scroll
const PARALLAX_PCT = 6; // horizontal percentage counter-shift inside each aperture
const SPROCKETS_PER_FRAME = 10; // perforations rendered along top and bottom rails per frame
const TRACK_VH = 460; // scroll runway height in viewport heights
const FRAMES = [
  { code: '01A', src: '/assets/abstract-01.jpg', title: 'Chromatic Drift', note: '35mm exposure · f/2.8 · 1/250s' },
  { code: '02A', src: '/assets/abstract-02.jpg', title: 'Orbital Arcs', note: '35mm exposure · f/4.0 · 1/500s' },
  { code: '03A', src: '/assets/abstract-03.jpg', title: 'Meridian Bands', note: '35mm exposure · f/5.6 · 1/125s' },
  { code: '04A', src: '/assets/abstract-04.jpg', title: 'Halftone Field', note: '35mm exposure · f/2.0 · 1/1000s' },
  { code: '05A', src: '/assets/abstract-05.jpg', title: 'Ochre Dunes', note: '35mm exposure · f/8.0 · 1/60s' },
  { code: '06A', src: '/assets/abstract-06.jpg', title: 'Signal Split', note: '35mm exposure · f/2.8 · 1/500s' },
  { code: '07A', src: '/assets/abstract-07.jpg', title: 'Concentric Study', note: '35mm exposure · f/4.0 · 1/250s' },
];
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const track = document.querySelector('[data-track]');
const counter = document.querySelector('[data-counter]');
const fill = document.querySelector('[data-fill]');
const titleEl = document.querySelector('[data-title]');
const noteEl = document.querySelector('[data-note]');
const ticksEl = document.querySelector('[data-ticks]');

track.style.height = `${TRACK_VH}vh`;

const sprocketMarkup = Array.from({ length: SPROCKETS_PER_FRAME }, () => '<span class="sprocket"></span>').join('');

FRAMES.forEach((frame, index) => {
  const article = document.createElement('article');
  article.className = 'film-frame';
  article.innerHTML = `
    <div class="rail-edge">
      <div class="edge-code">
        <span>▸ ${frame.code}</span>
        <span>KODAK 5219 · ${String(index + 1).padStart(2, '0')}</span>
      </div>
      <div class="sprockets" aria-hidden="true">${sprocketMarkup}</div>
    </div>
    <div class="aperture">
      <img src="${frame.src}" alt="${frame.title}" data-plate-img />
      <span class="aperture-tag">${frame.code} — ${frame.title}</span>
    </div>
    <div class="rail-edge">
      <div class="sprockets" aria-hidden="true">${sprocketMarkup}</div>
      <div class="edge-code">
        <span>35MM SAFETY</span>
        <span>FRAME ${frame.code}</span>
      </div>
    </div>
  `;
  strip.appendChild(article);

  const tick = document.createElement('span');
  tick.textContent = String(index + 1).padStart(2, '0');
  if (index === 0) tick.classList.add('is-active');
  ticksEl.appendChild(tick);
});

const images = [...strip.querySelectorAll('[data-plate-img]')];
const ticks = [...ticksEl.querySelectorAll('span')];

const maxScrollX = () => Math.max(0, strip.scrollWidth - window.innerWidth);

// Set initial states explicitly before building the scrubbed timeline.
gsap.set(strip, { x: 0 });
gsap.set(images, { xPercent: -PARALLAX_PCT });
gsap.set(fill, { scaleX: 0 });

let activeIndex = 0;

function updateReadout(progress) {
  const index = Math.min(FRAMES.length - 1, Math.round(progress * (FRAMES.length - 1)));
  gsap.set(fill, { scaleX: progress });
  if (index !== activeIndex) {
    ticks[activeIndex].classList.remove('is-active');
    ticks[index].classList.add('is-active');
    activeIndex = index;
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(FRAMES.length).padStart(2, '0')}`;
    titleEl.textContent = FRAMES[index].title;
    noteEl.textContent = FRAMES[index].note;
  }
}

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      updateReadout(self.progress);
    },
  },
});

timeline.to(strip, { x: () => -maxScrollX() }, 0);
timeline.to(images, { xPercent: PARALLAX_PCT }, 0);

window.addEventListener('resize', () => ScrollTrigger.refresh());
