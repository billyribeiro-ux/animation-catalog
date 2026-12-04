/**
 * Lightbox zoom morph. The clicked thumbnail's <img> is a shared element: Flip
 * records its rect, the image is re-parented into the centered stage of a dark
 * overlay, and Flip.from flies it from the grid tile to the big frame while the
 * veil fades in. Closing records the state again and sends it home the same way.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 2.2; // seconds the thumbnail-to-lightbox flight takes
const CLOSE = 1.5; // seconds the return flight takes
const EASE = 'power3.inOut'; // travel curve for both directions
// ---------------------------------------------------------------------------------------------

const lightbox = document.querySelector('.lightbox');
const veil = document.querySelector('.veil');
const slot = document.querySelector('.slot');
const stagecap = document.querySelector('.stagecap');
const closeBtn = document.querySelector('.close');
const works = gsap.utils.toArray('.work');

let current = null;
let busy = false;

function open(fig) {
  if (busy || current) return;
  busy = true;
  current = fig;

  const img = fig.querySelector('img');
  const state = Flip.getState(img);

  stagecap.textContent = fig.dataset.title;
  slot.appendChild(img);
  lightbox.classList.add('on');

  gsap.to(veil, { opacity: 1, duration: 1.1, ease: 'power2.out' });
  gsap.to(closeBtn, { autoAlpha: 1, duration: 0.5, delay: 0.5 });
  gsap.to(stagecap, { opacity: 1, duration: 0.6, delay: 0.6 });

  Flip.from(state, {
    duration: OPEN,
    ease: EASE,
    onComplete() {
      busy = false;
    },
  });
}

function close() {
  if (busy || !current) return;
  busy = true;

  const img = slot.querySelector('img');
  const state = Flip.getState(img);

  current.prepend(img);

  gsap.to(veil, { opacity: 0, duration: 0.8, ease: 'power2.in' });
  gsap.to(closeBtn, { autoAlpha: 0, duration: 0.3 });
  gsap.to(stagecap, { opacity: 0, duration: 0.35 });

  Flip.from(state, {
    duration: CLOSE,
    ease: EASE,
    onComplete() {
      lightbox.classList.remove('on');
      current = null;
      busy = false;
    },
  });
}

works.forEach((fig) => fig.addEventListener('click', () => open(fig)));
lightbox.addEventListener('click', (event) => {
  if (event.target === veil || event.target === lightbox || closeBtn.contains(event.target)) close();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
