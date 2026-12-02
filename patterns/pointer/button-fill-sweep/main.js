/**
 * Fill sweep: on hover a colored fill rises from below a button with a curved, liquid leading
 * edge that flattens once it arrives. A second label rides inside the fill, moving with it, so
 * the text appears to stay put and only changes color as the level passes. On leave the fill
 * keeps going and lifts out through the top. While the button is hot a soft sheen crosses it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE_DURATION = 0.55; // seconds for the fill to rise
const RISE_EASE = 'power3.out';
const LEAVE_DURATION = 0.5; // seconds for the fill to lift out
const LEAVE_EASE = 'power3.in';
const FLATTEN_DELAY = 0.28; // seconds after arrival that the leading edge starts to flatten
const FLATTEN_DURATION = 0.3; // seconds for it to flatten
const ARC = '50% 60%'; // leading edge: horizontal and vertical radius of the curve
const SHEEN_DURATION = 1.5; // seconds for a sheen to cross the filled button
const SHEEN_PAUSE = 1.2; // seconds between sheens
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = (seconds) => (reducedMotion ? 0 : seconds);

document.querySelectorAll('.btn').forEach((button) => {
  const fill = button.querySelector('.btn__fill');
  const copy = fill.querySelector('.btn__copy');
  const sheen = fill.querySelector('.btn__sheen');
  let glint = null;
  let leaving = null;

  const rest = () => {
    gsap.set(fill, { yPercent: 100, borderTopLeftRadius: ARC, borderTopRightRadius: ARC, borderBottomLeftRadius: '0% 0%', borderBottomRightRadius: '0% 0%' });
    gsap.set(copy, { yPercent: -100 });
    gsap.set(sheen, { xPercent: -130 });
  };
  rest();

  const pour = () => {
    leaving?.kill();
    glint?.kill();
    const rising = Number(gsap.getProperty(fill, 'yPercent')) > 0;
    // A fill on its way out turns around and comes back down.
    if (!rising) {
      gsap.set(fill, { borderTopLeftRadius: ARC, borderTopRightRadius: ARC, borderBottomLeftRadius: '0% 0%', borderBottomRightRadius: '0% 0%' });
      gsap.to(copy, { yPercent: 0, duration: time(0.3), ease: 'power3.out', overwrite: 'auto' });
    }
    const timeline = gsap.timeline();
    timeline
      .to(fill, { yPercent: 0, duration: time(RISE_DURATION), ease: RISE_EASE }, 0)
      .to(copy, { yPercent: 0, duration: time(RISE_DURATION), ease: RISE_EASE }, rising ? 0 : 0.001)
      // The leading edge flattens as the fill settles, like a surface coming to rest.
      .to(fill, { borderTopLeftRadius: '0% 0%', borderTopRightRadius: '0% 0%', duration: time(FLATTEN_DURATION), ease: 'power2.out' }, time(RISE_DURATION * 0.5 + FLATTEN_DELAY * 0.5))
      .add(() => {
        glint = gsap.fromTo(
          sheen,
          { xPercent: -130 },
          { xPercent: 330, duration: time(SHEEN_DURATION), ease: 'power1.inOut', repeat: -1, repeatDelay: SHEEN_PAUSE },
        );
      }, time(FLATTEN_DURATION));
  };

  const drain = () => {
    glint?.kill();
    glint = null;
    const timeline = gsap.timeline({ onComplete: rest });
    timeline
      .set(fill, { borderTopLeftRadius: '0% 0%', borderTopRightRadius: '0% 0%', borderBottomLeftRadius: ARC, borderBottomRightRadius: ARC })
      .to(fill, { yPercent: -100, duration: time(LEAVE_DURATION), ease: LEAVE_EASE }, 0)
      .to(copy, { yPercent: -100, duration: time(LEAVE_DURATION), ease: LEAVE_EASE }, 0);
    leaving = timeline;
  };

  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && pour());
  button.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && drain());
  button.addEventListener('focus', () => button.matches(':focus-visible') && pour());
  button.addEventListener('blur', drain);
});
