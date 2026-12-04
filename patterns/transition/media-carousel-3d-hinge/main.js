/**
 * Folio hinge carousel. Two leaves sit stacked inside a perspective stage; the top leaf
 * swings out around its vertical spine while a shade deepens across it, and the leaf
 * beneath settles up from a slight scale and dim. Forward turns hinge on the left edge,
 * backward turns on the right edge, like a folio opened from either side.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for one leaf turn
const EASE = 'power2.inOut';
const SETTLE_FROM = 0.94; // scale the incoming leaf starts from
const DIM_MAX = 0.3; // dim overlay on the incoming leaf at the start of the turn
const SHADOW_MAX = 0.5; // shade opacity on the turning leaf at the quarter turn
// ---------------------------------------------------------------------------------------------

const WORKS = [
  { src: '/assets/abstract-01.jpg', title: 'Loam study', note: 'Wool, undyed' },
  { src: '/assets/abstract-06.jpg', title: 'Meadow fold', note: 'Linen twill' },
  { src: '/assets/abstract-08.jpg', title: 'Kiln light', note: 'Raw silk' },
  { src: '/assets/abstract-04.jpg', title: 'River set', note: 'Cotton canvas' },
  { src: '/assets/abstract-02.jpg', title: 'Orchard grid', note: 'Felted alpaca' },
];

const layers = [...document.querySelectorAll('[data-folio]')];
const leafReadout = document.querySelector('[data-leaf]');
const dotsWrap = document.querySelector('[data-dots]');
let index = 0;
let top = 0;
let busy = false;

const dots = WORKS.map((work, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'dot' + (i === 0 ? ' on' : '');
  b.setAttribute('aria-label', work.title);
  b.addEventListener('click', () => {
    if (i !== index) turn(i > index ? 1 : -1);
  });
  dotsWrap.appendChild(b);
  return b;
});

gsap.set(layers[1], { zIndex: 1 });
gsap.set(layers[0], { zIndex: 2 });

function render(layer, i) {
  layer.querySelector('img').src = WORKS[i].src;
  layer.querySelector('img').alt = WORKS[i].title;
  layer.querySelector('.plate h3').textContent = WORKS[i].title;
  layer.querySelector('.plate p').textContent = WORKS[i].note;
  layer.querySelector('.num').textContent = `Leaf ${String(i + 1).padStart(2, '0')} — 05`;
}

function turn(dir) {
  if (busy) return;
  busy = true;
  const next = (index + dir + WORKS.length) % WORKS.length;
  const out = layers[top];
  const inn = layers[1 - top];
  top = 1 - top;
  index = next;
  render(inn, next);
  leafReadout.textContent = String(next + 1).padStart(2, '0');
  dots.forEach((d, i) => d.classList.toggle('on', i === next));

  gsap.set(inn, { zIndex: 1 });
  gsap.set(out, { zIndex: 2 });
  gsap.fromTo(inn.querySelector('.dim'), { opacity: DIM_MAX }, { opacity: 0, duration: DURATION, ease: 'power2.out' });
  gsap.fromTo(inn, { scale: SETTLE_FROM }, { scale: 1, duration: DURATION, ease: 'power2.out' });

  const shade = out.querySelector('.shade');
  gsap.fromTo(
    out,
    { rotationY: 0, transformOrigin: dir === 1 ? 'left center' : 'right center' },
    {
      rotationY: dir === 1 ? -180 : 180,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        shade.style.opacity = (SHADOW_MAX * Math.min(1, this.progress() * 2)).toFixed(3);
      },
      onComplete() {
        gsap.set(out, { rotationY: 0, zIndex: 1 });
        gsap.set(inn, { zIndex: 2 });
        busy = false;
      },
    }
  );
}

document.querySelector('[data-next]').addEventListener('click', () => turn(1));
document.querySelector('[data-prev]').addEventListener('click', () => turn(-1));
