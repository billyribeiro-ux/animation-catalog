/**
 * Lightbox zoom. Clicking a plate measures it, builds a fixed clone on top of exactly that
 * rectangle, and travels the clone to the largest centred rectangle that preserves the
 * plate's aspect — the manual FLIP that shared-element lightboxes are made of. Any click
 * sends the clone back to the thumbnail's rectangle and retires the overlay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.0; // seconds the clone takes to reach the centre
const EASE = 'power2.inOut'; // travel curve
const DIM = 1.2; // seconds the scrim takes to darken
const EXIT = 0.55; // seconds the return trip takes
const MAX_W = 0.88; // share of the viewport width the plate may occupy
const MAX_H = 0.76; // share of the viewport height the plate may occupy
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('[data-zoom]')];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let overlay = null;
let busy = false;

function destination(rect) {
  const scale = Math.min((window.innerWidth * MAX_W) / rect.width, (window.innerHeight * MAX_H) / rect.height);
  const width = rect.width * scale;
  const height = rect.height * scale;
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2 - 14,
    width,
    height,
  };
}

function open(figure) {
  if (busy || overlay) return;
  busy = true;
  const img = figure.querySelector('img');
  const first = img.getBoundingClientRect();
  const caption = img.dataset.caption || figure.querySelector('figcaption')?.textContent || '';

  overlay = document.createElement('div');
  overlay.className = 'lb';
  overlay.innerHTML = `
    <div class="lb-scrim"></div>
    <figure class="lb-plate">
      <img src="${img.currentSrc || img.src}" alt="${img.alt || ''}" draggable="false" />
      <figcaption></figcaption>
    </figure>`;
  overlay.querySelector('.lb-plate figcaption').textContent = caption;
  document.body.appendChild(overlay);

  const scrim = overlay.querySelector('.lb-scrim');
  const plate = overlay.querySelector('.lb-plate');
  const cap = overlay.querySelector('.lb-plate figcaption');

  gsap.set(plate, {
    left: first.left,
    top: first.top,
    width: first.width,
    height: first.height,
    borderRadius: 10,
  });
  gsap.set(img, { visibility: 'hidden' });
  overlay.addEventListener('click', close);

  const dest = destination(first);
  gsap
    .timeline({ onComplete: () => (busy = false) })
    .to(scrim, { opacity: 1, duration: REDUCED ? 0 : DIM, ease: 'power1.inOut' }, 0)
    .to(plate, { left: dest.left, top: dest.top, width: dest.width, height: dest.height, borderRadius: 6, duration: REDUCED ? 0 : ZOOM, ease: EASE }, 0)
    .to(cap, { opacity: 1, duration: REDUCED ? 0 : 0.7, ease: 'power1.out' }, REDUCED ? 0 : ZOOM * 0.55);
}

function close() {
  if (busy || !overlay) return;
  busy = true;
  const scrim = overlay.querySelector('.lb-scrim');
  const plate = overlay.querySelector('.lb-plate');
  const plateImg = plate.querySelector('img');
  const figure = plates.find((candidate) => candidate.querySelector('img').src === plateImg.src);
  const back = figure ? figure.querySelector('img').getBoundingClientRect() : destination(plate.getBoundingClientRect());

  gsap
    .timeline({
      onComplete: () => {
        overlay.remove();
        overlay = null;
        plates.forEach((candidate) => gsap.set(candidate.querySelector('img'), { visibility: 'visible' }));
        busy = false;
      },
    })
    .to(plate, { left: back.left, top: back.top, width: back.width, height: back.height, borderRadius: 10, duration: REDUCED ? 0 : EXIT, ease: 'power3.in' }, 0)
    .to(scrim, { opacity: 0, duration: REDUCED ? 0 : EXIT }, 0.12);
}

plates.forEach((figure) => {
  figure.addEventListener('click', () => open(figure));
});
