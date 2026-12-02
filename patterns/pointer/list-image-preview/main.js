/**
 * List image preview: a table-like list of project rows shares one floating picture beside it.
 * Hovering a row slides the picture to that row with a long settle, wipes in that project's
 * image and swaps the caption; the row steps in and its number turns accent while the other
 * rows fade. While the pointer rests, the image eases back from a slight zoom.
 * Native cursor stays visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.75; // seconds for the picture to slide to a row
const SLIDE_EASE = 'power4.out';
const REVEAL_EASE = 'back.out(1.35)'; // how the picture scales in on first hover
const REVEAL_DURATION = 0.7; // seconds for that first scale-in
const WIPE_DURATION = 0.65; // seconds for the next image to wipe over the last
const WIPE_EASE = 'power3.out';
const SETTLE_ZOOM = 1.12; // the image starts this much larger and eases back while hovered
const SETTLE_DURATION = 4.5; // seconds for that zoom to settle
const CAPTION_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rows = [...document.querySelectorAll('.row')];
const list = document.querySelector('.rows');
const preview = document.querySelector('.preview');
const pictures = new Map([...preview.querySelectorAll('[data-preview-img]')].map((img) => [img.dataset.previewImg, img]));
const place = preview.querySelector('.place');
const area = preview.querySelector('.area');
const clamp = gsap.utils.clamp;

const meta = {
  dune: ['Comporta, PT', '340 m²'],
  arc: ['Seoul, KR', '1,200 m²'],
  stripe: ['Copenhagen, DK', '210 m²'],
  mosaic: ['Sharjah, AE', 'Pavilion'],
  dots: ['Rotterdam, NL', 'Tower'],
  circles: ['Portland, US', '9,800 m²'],
};

const clearActive = () => {
  list.classList.remove('has-active');
  rows.forEach((row) => row.classList.remove('is-active'));
};

const setActive = (row) => {
  list.classList.add('has-active');
  rows.forEach((other) => other.classList.toggle('is-active', other === row));
};

if (finePointer && !reducedMotion) {
  gsap.set(preview, { autoAlpha: 0, scale: 0.62 });
  const caption = place.parentNode;
  let current = null;
  let shown = false;

  rows.forEach((row) => {
    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      const key = row.dataset.preview;
      const img = pictures.get(key);
      if (!img) return;

      // Centre the picture on the row, but never let it leave the list.
      const top = clamp(
        list.offsetTop,
        list.offsetTop + list.offsetHeight - preview.offsetHeight,
        row.offsetTop + row.offsetHeight / 2 - preview.offsetHeight / 2,
      );
      if (!shown) gsap.set(preview, { y: top });
      else gsap.to(preview, { y: top, duration: SLIDE_DURATION, ease: SLIDE_EASE, overwrite: 'auto' });

      if (key !== current) {
        current = key;
        // The new image wipes up over whichever was showing.
        img.parentNode.insertBefore(img, caption);
        pictures.forEach((other) => other !== img && gsap.set(other, { scale: 1 }));
        gsap.killTweensOf(img);
        gsap.fromTo(
          img,
          { clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_DURATION, ease: WIPE_EASE },
        );
        gsap.fromTo(img, { scale: SETTLE_ZOOM }, { scale: 1, duration: SETTLE_DURATION, ease: 'none' });
        const [nextPlace, nextArea] = meta[key] ?? ['', ''];
        gsap.killTweensOf(caption);
        gsap.fromTo(
          caption,
          { yPercent: 100 },
          {
            yPercent: 0,
            duration: 0.6,
            ease: CAPTION_EASE,
            onStart: () => {
              place.textContent = nextPlace;
              area.textContent = nextArea;
            },
          },
        );
      }

      if (!shown) {
        shown = true;
        gsap.to(preview, { autoAlpha: 1, duration: 0.25, overwrite: 'auto' });
        gsap.to(preview, { scale: 1, duration: REVEAL_DURATION, ease: REVEAL_EASE, overwrite: 'auto' });
      }
      setActive(row);
    });
  });

  const hide = () => {
    if (!shown) return;
    shown = false;
    pictures.forEach((img) => gsap.killTweensOf(img));
    gsap.to(preview, { autoAlpha: 0, scale: 0.62, duration: 0.4, ease: 'power3.in', overwrite: 'auto' });
    clearActive();
  };
  list.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && hide());
  document.documentElement.addEventListener('pointerleave', hide);
} else {
  // Without the hover picture the rows stay plainly readable: nothing dims.
  clearActive();
}
