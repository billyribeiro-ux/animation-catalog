/**
 * Word swap crossfade: a headline holds one rotating word. On each cycle the current word blurs
 * upward and away while the next word rises into focus, and the sentence reflows smoothly
 * because the holder's width is tweened to the incoming word's measured width.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.35; // seconds a word holds the stage, fully readable
const FADE = 0.65; // seconds of the crossfade itself
const FIRST = 0.7; // seconds before the first swap
const IN_DELAY = 0.15; // seconds the incoming word lags the outgoing one
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-swap]');

document.fonts.ready.then(() => {
  const words = [...box.querySelectorAll('.w')];
  const widths = words.map((word) => word.offsetWidth);
  let shown = 0;

  gsap.set(words.slice(1), { autoAlpha: 0 });
  gsap.set(words[0], { autoAlpha: 1 });
  gsap.set(box, { width: widths[0] });

  const loop = gsap.timeline({ repeat: -1 });
  let cross = FIRST;

  words.forEach(() => {
    const outgoing = words[shown];
    shown = (shown + 1) % words.length;
    const incoming = words[shown];
    // Positions are absolute seconds; the period is FADE + IN_DELAY + HOLD.
    loop.to(
      outgoing,
      { autoAlpha: 0, yPercent: -42, filter: 'blur(6px)', duration: FADE * 0.9, ease: 'power2.in' },
      cross
    );
    loop.fromTo(
      incoming,
      { autoAlpha: 0, yPercent: 36, filter: 'blur(6px)' },
      {
        autoAlpha: 1,
        yPercent: 0,
        filter: 'blur(0px)',
        duration: FADE,
        ease: 'power2.out',
        immediateRender: false,
      },
      cross + IN_DELAY
    );
    loop.to(box, { width: widths[shown], duration: FADE, ease: 'power3.inOut' }, cross);
    cross += FADE + IN_DELAY + HOLD;
  });
});
