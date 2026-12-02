/**
 * Slide over. The next view is a sheet that rises from the bottom edge and settles over the
 * current page, which recedes behind it: scaled down, dimmed and given rounded corners. The
 * sheet's content trails its edge, so it reads as carried rather than glued on. Closing runs
 * the same move back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 1.25; // seconds for the sheet to cover the page
const EASE = 'power3.inOut';
const CARRY = 12; // percent of its height by which the sheet's content trails its edge
const RECEDE = 0.94; // scale of the page left behind
const DIM = 0.5; // opacity of the shade over the page left behind
const CORNER = 18; // pixel radius the receding page's corners take on
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const page = document.querySelector('[data-view="cover"]');
const sheet = document.querySelector('[data-view="sheet"]');
const inner = sheet.querySelector('.sheet__inner');
const shade = page.querySelector('.shade');
let moving = false;

// The sheet rests a full height below the viewport, its content already trailing. The rest
// pose is set here as percentages so the tween below moves them as percentages; read from the
// stylesheet alone, GSAP would see 100% as so many pixels and leave the sheet where it is.
gsap.set(sheet, { yPercent: 100, y: 0 });
gsap.set(inner, { yPercent: CARRY, y: 0 });

function toggle(open) {
  if (moving) return;
  moving = true;
  const duration = reduceMotion ? 0 : SLIDE;
  gsap.set(sheet, { autoAlpha: 1 });
  gsap
    .timeline({
      onComplete() {
        if (!open) gsap.set(sheet, { autoAlpha: 0 });
        moving = false;
      },
    })
    .to(sheet, { yPercent: open ? 0 : 100, duration, ease: EASE }, 0)
    .to(inner, { yPercent: open ? 0 : CARRY, duration, ease: EASE }, 0)
    .to(page, { scale: open ? RECEDE : 1, borderRadius: open ? CORNER : 0, duration, ease: EASE }, 0)
    .to(shade, { opacity: open ? DIM : 0, duration, ease: EASE }, 0);
}

document.querySelectorAll('[data-go]').forEach((trigger) => {
  trigger.addEventListener('click', () => toggle(trigger.dataset.go === 'sheet'));
});

// First paint waits for the fonts, then the cover arrives in reading order.
if (reduceMotion) gsap.set(page.querySelectorAll('[data-io]'), { clearProps: 'all' });
else {
  document.fonts.ready.then(() =>
    gsap.fromTo(
      page.querySelectorAll('[data-io]'),
      { y: 26, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 1, ease: 'power3.out', stagger: 0.07, delay: 0.1 },
    ),
  );
}
