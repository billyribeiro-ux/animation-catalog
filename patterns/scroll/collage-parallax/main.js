/**
 * Collage parallax: pictures are absolutely placed around a title card. One scrubbed timeline
 * moves each picture from one end of its drift to the other; `data-speed` sets how far and in
 * which direction, `data-rotate` its tilt at each end. The card drifts a little against them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the pictures lag behind the scroll
const DRIFT = 0.15; // fraction of the viewport height a picture at data-speed="1" travels from the centre of its range to either end
const CARD_DRIFT = 14; // px the title card travels the other way, across the whole track
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('.item')];
const card = document.querySelector('[data-card]');
const readout = document.querySelector('[data-readout]');

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});

items.forEach((item) => {
  const speed = Number(item.dataset.speed);
  const [from, to] = item.dataset.rotate.split(' ').map(Number);
  timeline.fromTo(
    item,
    { y: () => -speed * DRIFT * window.innerHeight, rotation: from },
    { y: () => speed * DRIFT * window.innerHeight, rotation: to },
    0,
  );
});

timeline.fromTo(card, { y: CARD_DRIFT }, { y: -CARD_DRIFT }, 0);
