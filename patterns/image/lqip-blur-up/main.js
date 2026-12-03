/**
 * LQIP blur-up.
 *
 * Each plate renders a true low-quality image placeholder: the photograph is drawn into a tiny
 * canvas a few dozen pixels wide, stretched over the plate and blurred. When the full image
 * "arrives", a mid-blur step crossfades in and the sharp image resolves on top, so the picture
 * sharpens in two visible stages instead of popping. The staggered arrival keeps a busy grid
 * feeling alive rather than flashing all at once.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOAD_DELAY = 1.45; // seconds before the first full image arrives
const STAGGER = 0.55; // seconds between successive plates arriving
const LQIP_W = 30; // placeholder canvas width in px
const LQIP_H = 18; // placeholder canvas height in px
const MID_BLUR = 5; // px of blur on the intermediate step
// -----------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('[data-plate]')];

const loadImage = (src) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.src = src;
  });

gsap.from('[data-rise]', { y: 30, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.14 });

Promise.all(plates.map((plate) => loadImage(plate.dataset.src))).then((images) => {
  const master = gsap.timeline();
  plates.forEach((plate, index) => {
    const image = images[index];
    const canvas = plate.querySelector('canvas');
    const mid = plate.querySelector('.mid');
    const sharp = plate.querySelector('.sharp');
    const state = plate.closest('figure').querySelector('[data-state]');

    canvas.width = LQIP_W;
    canvas.height = LQIP_H;
    const ctx = canvas.getContext('2d');
    const cover = Math.max(LQIP_W / image.naturalWidth, LQIP_H / image.naturalHeight);
    const w = image.naturalWidth * cover;
    const h = image.naturalHeight * cover;
    ctx.drawImage(image, (LQIP_W - w) / 2, (LQIP_H - h) / 2, w, h);
    mid.src = image.src;
    sharp.src = image.src;
    mid.style.filter = `blur(${MID_BLUR}px) brightness(0.96)`;

    gsap.set(canvas, { scale: 1.18 });
    gsap.set(mid, { opacity: 0, scale: 1.07 });
    gsap.set(sharp, { opacity: 0, scale: 1.04 });
    gsap.to(canvas, { scale: 1.23, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });

    const at = LOAD_DELAY + index * STAGGER;
    master.add(() => {
      state.textContent = `lqip ${LQIP_W} × ${LQIP_H}`;
    }, Math.max(0.2, at - 0.4))
      .to(mid, { opacity: 1, duration: 0.5, ease: 'power1.inOut' }, at)
      .add(() => {
        state.textContent = 'step 1 / 2 — coarse';
      }, at + 0.05)
      .to(sharp, { opacity: 1, duration: 0.9, ease: 'power1.inOut' }, at + 0.55)
      .to(sharp, { scale: 1, duration: 1.5, ease: 'power2.out' }, at + 0.55)
      .to(mid, { opacity: 0, duration: 0.7, ease: 'power1.out' }, at + 1.05)
      .to(canvas, { autoAlpha: 0, duration: 0.6, ease: 'power1.out' }, at + 1.1)
      .add(() => {
        state.textContent = 'full · sharp';
      }, at + 1.5)
      .to(sharp, { scale: 1.03, duration: 8, ease: 'sine.inOut', yoyo: true, repeat: -1 }, at + 2.2);
  });
});
