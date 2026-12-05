/**
 * Depth fade layers. A landscape and its depth map are cut into three planes on a 2D canvas:
 * each plane is the full picture masked to one band of depth. A blurred copy sits underneath,
 * and as the story scrolls the planes fade in over it from far to near, each landing with a
 * little more travel than the one behind it, so the valley comes into focus front to back.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.25; // seconds the planes lag behind the scroll
const FADE = 0.26; // share of the scroll one plane takes to come into focus
const BANDS = [
  // Depth-map brightness runs from 0 (far) to 1 (near). Bands overlap so no seam ever shows.
  { name: 'background', from: 0, to: 0.5, at: 0, travel: 0 }, // sky, sun and the far range: on screen from the start
  { name: 'midground', from: 0.3, to: 0.7, at: 0.22, travel: 70 }, // at: when the plane starts; travel: px it drifts up
  { name: 'foreground', from: 0.6, to: 1.01, at: 0.56, travel: 130 },
];
// ---------------------------------------------------------------------------------------------

const load = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });

// --- Cut the depth map into one alpha mask per plane -----------------------------------------
const depth = await load('/assets/depth-map.jpg');
const canvas = document.createElement('canvas');
canvas.width = depth.naturalWidth;
canvas.height = depth.naturalHeight;
const context = canvas.getContext('2d', { willReadFrequently: true });
context.drawImage(depth, 0, 0);
const source = context.getImageData(0, 0, canvas.width, canvas.height);

for (const { name, from, to } of BANDS) {
  const mask = context.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < source.data.length; i += 4) {
    const level = source.data[i] / 255;
    mask.data[i] = mask.data[i + 1] = mask.data[i + 2] = 255;
    mask.data[i + 3] = level >= from && level < to ? 255 : 0;
  }
  context.putImageData(mask, 0, 0);
  const url = `url("${canvas.toDataURL()}")`;
  document.querySelectorAll(`[data-mask="${name}"]`).forEach((node) => {
    node.style.webkitMaskImage = url;
    node.style.maskImage = url;
  });
}

// --- Bring the planes in from far to near ----------------------------------------------------
const layers = Object.fromEntries([...document.querySelectorAll('[data-layer]')].map((layer) => [layer.dataset.layer, layer]));
const bars = [...document.querySelectorAll('.legend .bar span')];
const rows = [...document.querySelectorAll('.legend .row')];

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        BANDS.forEach((band, index) => {
          const progress = band.at ? gsap.utils.clamp(0, 1, (self.progress - band.at) / FADE) : 1;
          gsap.set(bars[index], { scaleX: progress });
          rows[index].classList.toggle('is-on', progress > 0.5);
        });
      },
    },
  });
  BANDS.filter((band) => band.at > 0).forEach((band) => {
    timeline.fromTo(layers[band.name], { autoAlpha: 0, y: band.travel }, { autoAlpha: 1, y: 0, duration: FADE, ease: 'power2.out' }, band.at);
  });
}
