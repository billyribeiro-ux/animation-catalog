/**
 * Perspective shelf tilt: a row of angled 3D album covers pivots straight toward the viewer
 * one-by-one as scroll scrubs across the shelf, lifting the focused sleeve forward in Z.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the shelf focus wave lags behind scroll
const MAX_TILT = 52; // maximum Y-axis tilt angle in degrees for angled covers
const FOCUS_LIFT_Z = 105; // px the centered cover pulls forward toward the viewer
const FOCUS_SCALE = 1.12; // scale boost on the straight-facing cover
const SPREAD_X = 18; // px of breathing room pushed around the active cover
// ---------------------------------------------------------------------------------------------

const albums = gsap.utils.toArray('[data-album]');
const nowTitle = document.querySelector('[data-now-title]');
const nowArtist = document.querySelector('[data-now-artist]');
const nowCat = document.querySelector('[data-now-cat]');
const dotsWrap = document.querySelector('[data-dots]');

const dots = albums.map(() => {
  const dot = document.createElement('span');
  dot.className = 'dot';
  dotsWrap.appendChild(dot);
  return dot;
});

function renderShelf(progress) {
  const focus = progress * (albums.length - 1);
  const nearest = Math.round(focus);

  albums.forEach((album, index) => {
    const delta = index - focus; // 0 when focused, negative to left, positive to right
    const bell = Math.exp(-(delta * delta) * 1.45);
    const angle = gsap.utils.clamp(-MAX_TILT, MAX_TILT, -delta * 38);
    const z = bell * FOCUS_LIFT_Z - (1 - bell) * 40;
    const scale = 0.86 + bell * (FOCUS_SCALE - 0.86);
    const shiftX = Math.tanh(delta * 1.3) * SPREAD_X;
    const opacity = 0.56 + bell * 0.44;

    gsap.set(album, {
      rotateY: angle,
      z,
      x: shiftX,
      scale,
      opacity,
      zIndex: Math.round(10 + bell * 20),
    });
    album.classList.toggle('is-focused', index === nearest);
    dots[index].classList.toggle('active', index === nearest);
  });

  const active = albums[nearest];
  nowTitle.textContent = active.dataset.title;
  nowArtist.textContent = `${active.dataset.artist.toUpperCase()} · ${active.dataset.year}`;
  nowCat.textContent = active.dataset.cat;
}

renderShelf(0);

const shelf = { progress: 0 };
gsap.to(shelf, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderShelf(shelf.progress);
  },
});
