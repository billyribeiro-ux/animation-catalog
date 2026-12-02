/**
 * Caption slide. Each picture carries a caption below its bottom edge. On hover a scrim fades
 * in, the caption slides up over the picture and its lines follow a beat later from inside
 * clipped masks. On leave everything drops back below the frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHOW = 0.7; // seconds the caption takes to rise
const HIDE = 0.5; // seconds it takes to drop back
const STAGGER = 0.07; // seconds between the caption's lines
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('.card').forEach((card) => {
  const caption = card.querySelector('.caption');
  const lines = card.querySelectorAll('.line > *');
  const show = gsap
    .timeline({ paused: true })
    .to(card.querySelector('.scrim'), { opacity: 1, duration: SHOW * 0.8, ease: 'none' }, 0)
    .fromTo(caption, { yPercent: 100 }, { yPercent: 0, duration: SHOW, ease: EASE }, 0)
    .fromTo(lines, { yPercent: 100 }, { yPercent: 0, duration: SHOW * 0.9, ease: EASE, stagger: STAGGER }, 0.05);

  card.addEventListener('pointerenter', () => show.timeScale(1).play());
  card.addEventListener('pointerleave', () => show.timeScale(show.duration() / HIDE).reverse());
});
