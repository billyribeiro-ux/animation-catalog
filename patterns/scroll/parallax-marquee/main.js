/**
 * Parallax marquee. Three oversized rows of repeated type and imagery sit on a fixed stage;
 * one scrubbed timeline maps the page's scroll progress onto each row's xPercent, so the
 * scroll position itself rolls the tickers. Neighbouring rows travel at different speeds and
 * in opposite directions, which is what gives the composition its parallax depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the rows lag behind the scroll
const TRACK_VH = 560; // height of the scroll track, in viewport heights
// xPercent each row travels over the full scroll; the sign sets the direction.
const DRIFT = [-16, 13, -7];
// ---------------------------------------------------------------------------------------------

const ROWS = [
  {
    sel: '.row-a',
    items: ['Kinetic', 'img:/assets/abstract-05.jpg', 'Identities', 'img:/assets/abstract-02.jpg', 'alt:In Motion', 'img:/assets/abstract-08.jpg'],
    repeat: 3,
  },
  {
    sel: '.row-b',
    items: ['Scroll', 'img:/assets/abstract-04.jpg', 'Drives', 'img:/assets/abstract-06.jpg', 'The', 'Ticker'],
    repeat: 4,
  },
  {
    sel: '.row-c',
    items: ['Offset', 'img:/assets/abstract-01.jpg', 'Parallax', 'Tempo', 'img:/assets/abstract-07.jpg', 'Depth'],
    repeat: 4,
  },
];

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const track = document.querySelector('[data-track]');

track.style.height = `${TRACK_VH}vh`;

// Build the repeated clusters before any scroll measuring happens.
ROWS.forEach(({ sel, items, repeat }) => {
  const row = document.querySelector(sel);
  for (let copy = 0; copy < repeat; copy++) {
    const cluster = document.createElement('div');
    cluster.className = 'cluster';
    if (copy > 0) cluster.setAttribute('aria-hidden', 'true');
    items.forEach((item) => {
      if (item.startsWith('img:')) {
        const img = document.createElement('img');
        img.src = item.slice(4);
        img.alt = '';
        cluster.appendChild(img);
      } else {
        const word = document.createElement('span');
        word.className = item.startsWith('alt:') ? 'word alt' : 'word';
        word.textContent = item.replace(/^alt:/, '');
        cluster.appendChild(word);
      }
    });
    row.appendChild(cluster);
  }
});

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

ROWS.forEach(({ sel }, index) => {
  const row = document.querySelector(sel);
  const drift = DRIFT[index];
  if (drift < 0) timeline.fromTo(row, { xPercent: 0 }, { xPercent: drift }, 0);
  else timeline.fromTo(row, { xPercent: -drift }, { xPercent: 0 }, 0);
});
