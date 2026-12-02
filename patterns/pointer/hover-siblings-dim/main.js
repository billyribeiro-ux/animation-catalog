/**
 * Hover siblings dim.
 *
 * Hovering any plate dims, desaturates, and slightly recedes every sibling into the dark
 * gallery ground so the hovered work commands full luminance and color contrast, enhanced
 * by a pointer-tracked specular spotlight and subtle inner image parallax.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIM_OPACITY = 0.18; // opacity that non-hovered sibling plates recede to
const DIM_SCALE = 0.965; // subtle scale reduction on dimmed siblings
const DIM_SATURATE = 0.15; // saturation multiplier on dimmed siblings
const FOCUS_SCALE = 1.035; // gentle scale lift on the spotlighted plate
const DIM_DURATION = 1.2; // seconds for the focus spotlight and sibling dim transition
const PARALLAX_PX = 14; // px inner image tracking inside the spotlighted plate
const FOLLOW_SPEED = 7.5; // exponential smoothing rate for the spotlight and parallax
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-plates]');
const readout = document.querySelector('[data-readout]');
const plates = [...document.querySelectorAll('[data-plate]')].map((el, index) => ({
  el,
  index,
  title: el.dataset.title,
  img: el.querySelector('img'),
  media: el.querySelector('.media'),
  tx: 0,
  ty: 0,
  px: 0,
  py: 0,
  sx: 50,
  sy: 50,
  tsx: 50,
  tsy: 50,
}));

let activeIndex = -1;

function setFocus(index) {
  activeIndex = index;

  if (index < 0) {
    readout.innerHTML = 'Exhibition · <b>All 06 Plates</b>';
    plates.forEach((plate) => {
      plate.el.classList.remove('is-focused');
      plate.tx = 0;
      plate.ty = 0;
      gsap.to(plate.el, {
        opacity: 1,
        scale: 1,
        filter: 'saturate(1) brightness(1)',
        duration: 0.7,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
    return;
  }

  readout.innerHTML = `Spotlight · <b>${plates[index].title}</b>`;

  plates.forEach((plate) => {
    const focused = plate.index === index;
    plate.el.classList.toggle('is-focused', focused);

    if (focused) {
      gsap.to(plate.el, {
        opacity: 1,
        scale: FOCUS_SCALE,
        filter: 'saturate(1.1) brightness(1.06)',
        duration: DIM_DURATION * 0.75,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    } else {
      plate.tx = 0;
      plate.ty = 0;
      gsap.to(plate.el, {
        opacity: DIM_OPACITY,
        scale: DIM_SCALE,
        filter: `saturate(${DIM_SATURATE}) brightness(0.62)`,
        duration: DIM_DURATION,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  });
}

function updatePointer(event, plate) {
  const rect = plate.media.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const v = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  plate.tsx = u * 100;
  plate.tsy = v * 100;
  plate.tx = (u * 2 - 1) * PARALLAX_PX;
  plate.ty = (v * 2 - 1) * PARALLAX_PX;
}

plates.forEach((plate) => {
  plate.el.addEventListener('pointerenter', (event) => {
    updatePointer(event, plate);
    plate.sx = plate.tsx;
    plate.sy = plate.tsy;
    setFocus(plate.index);
  });

  plate.el.addEventListener('pointermove', (event) => {
    if (activeIndex !== plate.index) setFocus(plate.index);
    updatePointer(event, plate);
  });
});

container.addEventListener('pointerleave', () => {
  setFocus(-1);
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const alpha = 1 - Math.exp(-FOLLOW_SPEED * dt);

  plates.forEach((plate) => {
    plate.px += (plate.tx - plate.px) * alpha;
    plate.py += (plate.ty - plate.py) * alpha;
    plate.sx += (plate.tsx - plate.sx) * alpha;
    plate.sy += (plate.tsy - plate.sy) * alpha;

    gsap.set(plate.img, { x: -plate.px, y: -plate.py });
    if (plate.index === activeIndex) {
      plate.el.style.setProperty('--sx', `${plate.sx.toFixed(1)}%`);
      plate.el.style.setProperty('--sy', `${plate.sy.toFixed(1)}%`);
    }
  });
});
