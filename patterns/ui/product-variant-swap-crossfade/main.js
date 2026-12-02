/**
 * Product variant swap crossfade.
 *
 * Two stacked image layers alternate as front and back buffers. Selecting a new finish loads its
 * artwork onto the hidden layer, places it on top and crossfades it in with a gentle scale settle
 * while the outgoing image recedes, synchronized with the finish pill and SKU metadata.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.6; // seconds for the image crossfade and scale settle
const EASE = 'power2.inOut';
const SCALE_IN = 1.07; // incoming image starting scale before settling to 1
const SCALE_OUT = 0.96; // outgoing image ending scale as it fades out
// ---------------------------------------------------------------------------------------------

const VARIANTS = [
  { name: 'Vermilion Glaze', sku: 'VS-041-VRM', price: '$340', dot: '#c85b3c', src: '/assets/abstract-01.jpg' },
  { name: 'Sand Dune Matte', sku: 'VS-041-SND', price: '$360', dot: '#b6895b', src: '/assets/abstract-05.jpg' },
  { name: 'Cobalt Arc', sku: 'VS-041-CBL', price: '$380', dot: '#3b64a0', src: '/assets/abstract-02.jpg' },
  { name: 'Basalt Mosaic', sku: 'VS-041-BSL', price: '$395', dot: '#3d434e', src: '/assets/abstract-08.jpg' },
];

// Preload all variant images so crossfades start immediately with zero decode flash.
VARIANTS.forEach((v) => {
  const pre = new Image();
  pre.src = v.src;
});

const layers = [
  document.querySelector('[data-layer="a"]'),
  document.querySelector('[data-layer="b"]'),
];
const swatches = [...document.querySelectorAll('[data-variant]')];
const finishLabel = document.querySelector('[data-finish-label]');
const stageFinish = document.querySelector('[data-stage-finish]');
const stageSku = document.querySelector('[data-stage-sku]');
const stageDot = document.querySelector('[data-stage-dot]');
const priceEl = document.querySelector('[data-price]');

let activeVariant = 0;
let frontIndex = 0;
let zTop = 2;
let activeTl = null;

gsap.set(layers[0], { zIndex: 2, opacity: 1, scale: 1 });
gsap.set(layers[1], { zIndex: 1, opacity: 0, scale: SCALE_IN });

function selectVariant(index) {
  if (index === activeVariant) return;
  const variant = VARIANTS[index];
  const outgoing = layers[frontIndex];
  const incomingIndex = 1 - frontIndex;
  const incoming = layers[incomingIndex];
  const incomingImg = incoming.querySelector('img');

  if (activeTl) activeTl.kill();

  swatches.forEach((btn, i) => {
    const active = i === index;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  incomingImg.src = variant.src;
  incomingImg.alt = `Aurelia Table Lamp in ${variant.name}`;

  zTop += 1;
  gsap.set(incoming, { zIndex: zTop, opacity: 0, scale: SCALE_IN });

  activeTl = gsap.timeline();
  activeTl
    .to(incoming, { opacity: 1, scale: 1, duration: DURATION, ease: EASE }, 0)
    .to(outgoing, { opacity: 0, scale: SCALE_OUT, duration: DURATION, ease: EASE }, 0)
    .to(
      [stageFinish, stageSku, finishLabel, priceEl],
      {
        opacity: 0,
        y: -6,
        duration: DURATION * 0.28,
        ease: 'power2.in',
        onComplete() {
          stageFinish.textContent = variant.name;
          finishLabel.textContent = variant.name;
          stageSku.textContent = variant.sku;
          priceEl.textContent = variant.price;
          gsap.to(stageDot, { backgroundColor: variant.dot, duration: 0.4 });
        },
      },
      0.1
    )
    .to(
      [stageFinish, stageSku, finishLabel, priceEl],
      { opacity: 1, y: 0, duration: DURATION * 0.45, ease: 'power2.out' },
      DURATION * 0.42
    );

  frontIndex = incomingIndex;
  activeVariant = index;
}

swatches.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectVariant(Number(btn.dataset.variant));
  });
});
