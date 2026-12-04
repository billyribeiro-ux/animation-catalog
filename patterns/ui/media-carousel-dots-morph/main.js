/**
 * Carousel dots morph. The carousel advances itself; the active pagination dot stretches into
 * a pill whose inner fill sweeps left to right across the slide's duration, then collapses
 * back to a dot as the next one stretches. Images crossfade with a slow Ken Burns push and
 * the caption swaps with them. Clicking a dot seeks the loop to that slide.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 2.6;       // seconds each slide holds
const FADE = 0.6;        // seconds of crossfade between slides
const PUSH = 1.07;       // how far the Ken Burns push scales the image
const NUMERALS = ['I', 'II', 'III', 'IV'];
const TITLES = ['Meridian', 'Signal Bloom', 'Dune Study', 'Chrome Field'];
// ---------------------------------------------------------------------------------------------

const layers = [...document.querySelectorAll('[data-layer]')];
const dots = [...document.querySelectorAll('.dot')];
const progs = dots.map((dot) => dot.querySelector('.prog'));
const countLabel = document.querySelector('[data-count]');
const title = document.querySelector('[data-title]');
const sub = document.querySelector('[data-sub]');
const COUNT = layers.length;

gsap.set(layers, { autoAlpha: 0 });
gsap.set(layers[0], { autoAlpha: 1 });
gsap.set(progs, { scaleX: 0 });

function activate(i) {
  dots.forEach((dot, k) => {
    dot.classList.toggle('active', k === i);
    if (k !== i) gsap.set(progs[k], { scaleX: 0 });
  });
  countLabel.textContent = 'Plate ' + NUMERALS[i] + ' · ' + NUMERALS[COUNT - 1];
  title.textContent = TITLES[i];
  sub.textContent = 'Plate ' + NUMERALS[i] + ' — 2026';
  gsap.fromTo(
    [title, sub],
    { autoAlpha: 0, y: 8 },
    { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.06 }
  );
}

activate(0);
const tl = gsap.timeline({ repeat: -1, defaults: { ease: 'none' } });
layers.forEach((layer, i) => {
  const at = i * SLIDE;
  const img = layer.querySelector('img');
  tl.add(() => activate(i), at);
  tl.fromTo(layer, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE, ease: 'power1.out', immediateRender: false }, at);
  tl.fromTo(img, { scale: 1 }, { scale: PUSH, duration: SLIDE + FADE, immediateRender: false }, at);
  if (i < COUNT - 1) {
    tl.to(layer, { autoAlpha: 0, duration: FADE }, at + SLIDE);
  }
  tl.fromTo(progs[i], { scaleX: 0 }, { scaleX: 1, duration: SLIDE, immediateRender: false }, at);
});
// Fade the last plate out on the final beat so the loop restart lands on a crossfade.
tl.to(layers[COUNT - 1], { autoAlpha: 0, duration: FADE }, COUNT * SLIDE - FADE / 2);

dots.forEach((dot, i) => {
  dot.addEventListener('click', () => {
    tl.seek(i * SLIDE + 0.05, false);
  });
});
