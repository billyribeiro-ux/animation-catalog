/**
 * macOS-style dock magnification driven by scroll position.
 *
 * Scroll progress across the whole chapter run is mapped onto a continuous position along
 * the dock (0 .. tiles-1). Each tile reads a gaussian of its distance from that position,
 * so the active chapter's icon swells, the neighbours bulge in decreasing amounts, and the
 * whole wave slides smoothly along the dock as the page travels between sections.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 0.85; // how far the hot tile swells above its rest size
const SIGMA = 0.85; // width of the magnification falloff across neighbour tiles
const LIFT = 30; // pixels a fully swollen tile rises off the dock floor
const FOLLOW = 7; // how quickly the magnifier eases toward the scrolled position
const TIP_RANGE = 1.1; // distance (in tiles) at which a tooltip has fully faded
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');
const tiles = gsap.utils.toArray('.dock-tile');
const tips = gsap.utils.toArray('.dock-tip');
const caption = document.querySelector('[data-dock-caption]');
const N = chapters.length;

let target = 0; // scroll progress 0..1 straight from ScrollTrigger
let shown = 0; // eased progress the dock renders
let active = -1;

ScrollTrigger.create({
  trigger: '.journey',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    target = self.progress;
  },
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const gauss = (d) => Math.exp(-(d * d) / (2 * SIGMA * SIGMA));

function setActive(index) {
  if (index === active) return;
  active = index;
  caption.textContent = `0${index + 1} — ${tiles[index].dataset.tile}`;
  chapters.forEach((chapter, i) => chapter.classList.toggle('is-active', i === index));
  tiles.forEach((tile, i) => tile.classList.toggle('is-active', i === index));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  shown += (target - shown) * (1 - Math.exp(-FOLLOW * dt));

  const p = shown * (N - 1);
  let nearest = 0;
  let nearestDist = Infinity;
  tiles.forEach((tile, i) => {
    const d = i - p;
    const swell = gauss(d);
    const scale = 1 + AMP * swell;
    tile.style.transform = `translate3d(0, ${(-(scale - 1) * LIFT).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    tips[i].style.opacity = clamp01(1 - Math.abs(d) / TIP_RANGE).toFixed(3);
    if (Math.abs(d) < nearestDist) {
      nearestDist = Math.abs(d);
      nearest = i;
    }
  });
  setActive(nearest);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
