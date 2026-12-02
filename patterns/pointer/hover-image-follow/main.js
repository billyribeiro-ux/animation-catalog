/**
 * Hover image follow: links carrying data-peek reveal a small picture that trails the pointer
 * with a lag and tilts with its speed. The picture scales in with a soft overshoot and wipes up
 * from its bottom edge; moving to another link wipes the next picture over the last. While the
 * pointer rests, the picture drifts gently and its image settles from a slight zoom.
 * The native cursor stays visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAG = 0.55; // seconds the picture takes to catch up with the pointer
const FOLLOW_EASE = 'power3.out';
const OFFSET_X = 34; // px from the pointer to the picture's left edge
const OFFSET_Y = 26; // px from the pointer to the picture's top edge
const TILT = 0.028; // degrees of tilt per px/s of pointer speed
const MAX_TILT = 10; // degrees
const TILT_LAG = 0.6; // seconds the tilt takes to swing and return
const REVEAL_DURATION = 0.8; // seconds for the picture to scale in
const REVEAL_EASE = 'back.out(1.3)';
const WIPE_DURATION = 0.75; // seconds for the next picture to wipe over the last
const WIPE_EASE = 'power4.out';
const SETTLE_ZOOM = 1.16; // the image starts this much larger and eases back while hovered
const SETTLE_DURATION = 5; // seconds for that zoom to settle
const DRIFT = 7; // px the picture rises and falls while the pointer rests
const DRIFT_PERIOD = 2.8; // seconds for one rise and fall
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reducedMotion) {
  const peek = document.querySelector('.peek');
  const float = peek.querySelector('.peek__float');
  const frame = peek.querySelector('.peek__frame');
  const pictures = new Map([...peek.querySelectorAll('[data-peek-img]')].map((img) => [img.dataset.peekImg, img]));
  const links = [...document.querySelectorAll('[data-peek]')];
  const clamp = gsap.utils.clamp;

  gsap.set(peek, { autoAlpha: 0 });
  gsap.set(frame, { scale: 0.4 });
  const xTo = gsap.quickTo(peek, 'x', { duration: LAG, ease: FOLLOW_EASE });
  const yTo = gsap.quickTo(peek, 'y', { duration: LAG, ease: FOLLOW_EASE });
  const tiltTo = gsap.quickTo(peek, 'rotation', { duration: TILT_LAG, ease: 'power2.out' });

  const pointer = { x: 0, y: 0 };
  let seen = false;
  let last = null;
  let shown = false;
  let current = null;

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      // A tilt from horizontal speed: fast moves lean the picture, stillness straightens it.
      if (last && event.timeStamp > last.at) {
        const speed = (event.clientX - last.x) / Math.max((event.timeStamp - last.at) / 1000, 0.008);
        tiltTo(clamp(-MAX_TILT, MAX_TILT, speed * TILT));
      }
      last = { x: event.clientX, at: event.timeStamp };
      if (!seen) {
        seen = true;
        gsap.set(peek, { x: event.clientX + OFFSET_X, y: event.clientY + OFFSET_Y });
      }
      xTo(event.clientX + OFFSET_X);
      yTo(event.clientY + OFFSET_Y);
    },
    { passive: true },
  );

  const settleZoom = (img) =>
    gsap.fromTo(img, { scale: SETTLE_ZOOM }, { scale: 1, duration: SETTLE_DURATION, ease: 'none' });

  const show = (key) => {
    const img = pictures.get(key);
    if (!img) return;
    // The new picture wipes up over whichever was showing.
    img.parentNode.appendChild(img);
    if (key !== current) {
      pictures.forEach((other) => {
        if (other !== img) gsap.set(other, { scale: 1 });
      });
      gsap.killTweensOf(img);
      gsap.fromTo(
        img,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_DURATION, ease: WIPE_EASE },
      );
      settleZoom(img);
      current = key;
    }
    if (shown) return;
    shown = true;
    gsap.killTweensOf([peek, frame, float]);
    gsap.to(peek, { autoAlpha: 1, duration: 0.25 });
    gsap.to(frame, { scale: 1, duration: REVEAL_DURATION, ease: REVEAL_EASE });
    // A slow rise and fall keeps the picture alive under a resting pointer.
    gsap.fromTo(float, { y: 0 }, { y: -DRIFT, duration: DRIFT_PERIOD / 2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  };

  const hide = () => {
    if (!shown) return;
    shown = false;
    gsap.killTweensOf([frame, float]);
    gsap.to(peek, { autoAlpha: 0, duration: 0.3, delay: 0.08, overwrite: 'auto' });
    gsap.to(frame, { scale: 0.4, duration: 0.5, ease: 'power3.in', overwrite: 'auto' });
    gsap.to(float, { y: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
    pictures.forEach((img) => gsap.killTweensOf(img));
  };

  links.forEach((link) => {
    link.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && show(link.dataset.peek));
    link.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && hide());
  });
  document.documentElement.addEventListener('pointerleave', hide);
}
