/**
 * Density slider morph. A slider is quantised into four density steps; each step change
 * re-tiles the record grid through a GSAP Flip reflow, so cards breathe between cozy and
 * compact spacing while the drag is still moving. The thumb and readout track the value
 * live.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = ['cozy', 'snug', 'neat', 'compact']; // one per quantised density step
const FLIP_DURATION = 0.62; // seconds a reflow takes once a step boundary is crossed
const FLIP_EASE = 'power2.inOut';
const ALBUMS = [
  { title: 'Blue Arcana', artist: 'Vela Marsh', dur: '4:12', plays: '12.4k', year: '2024', img: '/assets/abstract-01.jpg', pos: '20% 30%' },
  { title: 'Copper Season', artist: 'The Railyard Choir', dur: '3:58', plays: '8.1k', year: '2023', img: '/assets/abstract-02.jpg', pos: '70% 20%' },
  { title: 'Stripe Studies', artist: 'Ora Niland', dur: '5:21', plays: '4.9k', year: '2025', img: '/assets/abstract-03.jpg', pos: '30% 60%' },
  { title: 'Noon Halftone', artist: 'Field Records', dur: '2:47', plays: '21.0k', year: '2024', img: '/assets/abstract-04.jpg', pos: '60% 40%' },
  { title: 'Dune Reel', artist: 'Cassia Vane', dur: '6:03', plays: '6.7k', year: '2022', img: '/assets/abstract-05.jpg', pos: '10% 80%' },
  { title: 'Signal Bloom', artist: 'Mirrorwave', dur: '3:33', plays: '9.8k', year: '2025', img: '/assets/abstract-06.jpg', pos: '40% 10%' },
  { title: 'Ellipse Garden', artist: 'June Aurelio', dur: '4:44', plays: '15.2k', year: '2023', img: '/assets/abstract-07.jpg', pos: '80% 70%' },
  { title: 'Mosaic Hours', artist: 'The Quiet Fit', dur: '3:05', plays: '3.4k', year: '2024', img: '/assets/abstract-08.jpg', pos: '50% 50%' },
  { title: 'Mesh Weather', artist: 'Vela Marsh', dur: '5:12', plays: '7.2k', year: '2025', img: '/assets/abstract-01.jpg', pos: '80% 60%' },
  { title: 'Arcs & Ink', artist: 'Ora Niland', dur: '2:58', plays: '11.6k', year: '2022', img: '/assets/abstract-02.jpg', pos: '20% 70%' },
  { title: 'Dot Sunset', artist: 'Cassia Vane', dur: '4:31', plays: '5.5k', year: '2024', img: '/assets/abstract-04.jpg', pos: '15% 25%' },
  { title: 'Greenroom', artist: 'June Aurelio', dur: '3:47', plays: '10.9k', year: '2023', img: '/assets/abstract-07.jpg', pos: '30% 20%' },
];
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const slider = document.querySelector('[data-slider]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const cards = ALBUMS.map((a) => {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML =
    `<div class="cover" style="background-image:url('${a.img}');background-position:${a.pos}"><i>${a.dur}</i></div>` +
    `<h2>${a.title}</h2><p>${a.artist}</p><div class="plays"><span>${a.plays} plays</span><span>${a.year}</span></div>`;
  grid.appendChild(el);
  return el;
});

let value = 0;
let step = 0;
let flipTween = null;

const travel = () => Math.max(1, slider.clientWidth - thumb.offsetWidth);

const applyStep = (next) => {
  if (next === step) return;
  step = next;
  if (flipTween) flipTween.kill();
  const state = Flip.getState(cards);
  grid.className = `grid d${next}`;
  flipTween = Flip.from(state, { duration: FLIP_DURATION, ease: FLIP_EASE, absolute: true, scale: false });
};

const setValue = (v) => {
  value = Math.max(0, Math.min(1, v));
  gsap.set(thumb, { x: value * travel() });
  gsap.set(fill, { scaleX: value });
  readout.textContent = `${STEPS[step]} · ${Math.round(value * 100)}%`;
  applyStep(Math.round(value * (STEPS.length - 1)));
};

thumb.addEventListener('pointerdown', (e) => {
  thumb.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const rect = slider.getBoundingClientRect();
    setValue((ev.clientX - rect.left - thumb.offsetWidth / 2) / travel());
  };
  const up = () => {
    thumb.removeEventListener('pointermove', move);
    thumb.removeEventListener('pointerup', up);
    thumb.removeEventListener('pointercancel', up);
  };
  thumb.addEventListener('pointermove', move);
  thumb.addEventListener('pointerup', up);
  thumb.addEventListener('pointercancel', up);
  move(e);
});

slider.addEventListener('pointerdown', (e) => {
  if (e.target !== thumb) {
    const rect = slider.getBoundingClientRect();
    setValue((e.clientX - rect.left - thumb.offsetWidth / 2) / travel());
  }
});

window.addEventListener('resize', () => setValue(value));
setValue(0);
