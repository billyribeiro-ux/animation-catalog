/**
 * Grid to full screen with Flip. Clicking a tile opens a viewer whose sheet is first placed
 * exactly on the tile's box, then released to its natural full-view box; Flip tweens between
 * the two. Closing runs the same idea in reverse, so the picture folds back into the grid.
 * Width and height are animated rather than scale, so the picture is never stretched.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.9; // seconds for the sheet to travel in either direction
const EASE = 'expo.inOut';
const TEXT_DELAY = 0.38; // seconds before the caption and close button begin arriving
const TEXT_DURATION = 0.6;
const PROJECTS = {
  orbits: { title: 'Orbits', kind: 'Identity', year: '2025', src: '/assets/abstract-07.jpg', text: 'A mark for a contemporary music label: three translucent discs that overlap differently on every release, printed in the label colours of that season.' },
  signal: { title: 'Signal field', kind: 'Data visualisation', year: '2024', src: '/assets/abstract-04.jpg', text: 'A wall piece for a network operations centre. One year of traffic collapses into a single field of dots whose size follows the load on each node.' },
  meridian: { title: 'Meridian', kind: 'Exhibition', year: '2025', src: '/assets/abstract-02.jpg', text: 'Wayfinding and posters for a survey of mid-century print. Every arc in the system is drawn from the same off-sheet centre.' },
  dusk: { title: 'Dusk line', kind: 'Editorial', year: '2024', src: '/assets/abstract-05.jpg', text: 'Cover art and chapter openers for a collected edition of essays on landscape, set in four flat colours that darken with each section.' },
  bias: { title: 'Bias cut', kind: 'Packaging', year: '2023', src: '/assets/abstract-03.jpg', text: 'A range of textiles cut on the cross. The stripe is the product: its angle is printed on every label and changes with the weight of the cloth.' },
  tessella: { title: 'Tessella', kind: 'Wayfinding', year: '2025', src: '/assets/abstract-08.jpg', text: 'Floor and signage for a design fair. Squares rotate to point visitors toward their hall and take their hue from the exhibitor index.' },
};
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const travel = reduced ? 0 : DURATION;
const root = document.documentElement;
const viewer = document.querySelector('[data-viewer]');
const veil = document.querySelector('[data-veil]');
const sheet = document.querySelector('[data-sheet]');
const picture = sheet.querySelector('img');
const meta = document.querySelector('[data-meta]');
const closeButton = document.querySelector('[data-close]');
const fields = { kicker: document.querySelector('[data-kicker]'), title: document.querySelector('[data-title]'), text: document.querySelector('[data-text]') };
const chrome = [meta, closeButton];
let active = null;

// Pin the sheet to a box given in viewport pixels, or let it fall back to its own inset.
const place = (box) => {
  Object.assign(sheet.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
};
const release = () => {
  Object.assign(sheet.style, { left: '', top: '', width: '', height: '' });
};

function open(tile) {
  const project = PROJECTS[tile.dataset.project];
  active = tile;
  const thumb = tile.querySelector('img');
  picture.src = project.src;
  picture.alt = thumb.alt;
  fields.kicker.textContent = `${project.kind} — ${project.year}`;
  fields.title.textContent = project.title;
  fields.text.textContent = project.text;

  viewer.hidden = false;
  root.classList.add('is-locked');
  place(tile.querySelector('.frame').getBoundingClientRect());
  const from = Flip.getState(sheet);
  release();
  Flip.from(from, { duration: travel, ease: EASE, scale: false });

  gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: Math.max(travel * 0.6, 0.01), ease: 'power2.out' });
  gsap.fromTo(chrome, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, delay: TEXT_DELAY, duration: TEXT_DURATION, ease: 'power3.out' });
  closeButton.focus({ preventScroll: true });
}

function close() {
  if (!active) return;
  const from = Flip.getState(sheet);
  place(active.querySelector('.frame').getBoundingClientRect());
  Flip.from(from, {
    duration: travel,
    ease: EASE,
    scale: false,
    onComplete: () => {
      viewer.hidden = true;
      release();
      root.classList.remove('is-locked');
      active.focus({ preventScroll: true });
      active = null;
    },
  });
  gsap.to(veil, { opacity: 0, duration: Math.max(travel * 0.7, 0.01), ease: 'power2.in' });
  gsap.to(chrome, { autoAlpha: 0, duration: 0.18 });
}

document.querySelectorAll('.tile').forEach((tile) => tile.addEventListener('click', () => open(tile)));
closeButton.addEventListener('click', close);
veil.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
