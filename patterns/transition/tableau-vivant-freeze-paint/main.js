/**
 * Tableau vivant freeze-paint.
 *
 * The page lives: an easel leans, a palette floats, a ribbon curls, dust drifts.
 * One click pauses all of it mid-gesture; brushstroke bands and a warm varnish
 * flood the frozen frame, a gilt frame and a brass plaque land on it, and then
 * the strokes sweep off to reveal the same study repainted as the new page.
 * The back link reverses the pass and un-freezes the room.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOOD_AT = 0.35; // seconds after the click when the first stroke band enters
const BAND_STAGGER = 0.12; // seconds between stroke bands
const VARNISH_AT = 0.45; // seconds after the click when varnish and weave fade in
const SWAP_AT = 1.36; // seconds after the click when the frozen scene swaps for the new page
const EXIT_AT = 1.44; // seconds after the click when the stroke bands sweep off
// ----------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('.band')];

// Opening state: the second page and the whole painting pass hidden.
gsap.set('.stageB', { autoAlpha: 0 });
gsap.set(['.weave', '.varnish', '.gilt', '.plaque'], { autoAlpha: 0 });
gsap.set(bands, { xPercent: -125 });
gsap.set('[data-b]', { autoAlpha: 0, y: 16 });

// The living room: everything drifts until the click freezes it mid-gesture.
const ambient = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } });
ambient
  .to('.easel', { rotation: 5.5, duration: 2.6 }, 0)
  .to('.palette', { y: -20, rotation: 6, duration: 1.7 }, 0)
  .to('.ribbonpath', { strokeDashoffset: 0, duration: 2.3 }, 0)
  .to('.motes i', { y: -48, duration: 2.5, stagger: 0.12 }, 0);

const tl = gsap.timeline({ paused: true });

// The copy panel stays in the room through the freeze — stopped where it
// stands, varnished and glazed like everything else. It leaves only with the
// repaint, when the whole old stage fades out beneath the strokes (SWAP_AT).

// Brushstroke bands sweep across and hold the frozen tableau.
bands.forEach((band, i) => {
  tl.fromTo(band, { xPercent: -125 }, { xPercent: 0, duration: 0.55, ease: 'power2.out' }, FLOOD_AT + i * BAND_STAGGER);
});
tl.to(['.varnish', '.weave'], { autoAlpha: 1, duration: 0.5, ease: 'power1.inOut' }, VARNISH_AT);
tl.to('.gilt', { autoAlpha: 1, duration: 0.4 }, 0.6);
tl.to('.plaque', { autoAlpha: 1, duration: 0.35 }, 0.85);

// Under the flood, the frozen scene crossfades into the new page.
tl.to('.stageA', { autoAlpha: 0, duration: 0.22, ease: 'power1.in' }, SWAP_AT);
tl.to('.stageB', { autoAlpha: 1, duration: 0.2, ease: 'power1.inOut' }, SWAP_AT);
tl.to('[data-b]', { autoAlpha: 1, y: 0, duration: 0.38, stagger: 0.06, ease: 'power2.out' }, SWAP_AT + 0.02);

// The strokes sweep off; the page reads as repainted.
bands.forEach((band, i) => {
  tl.to(band, { xPercent: 125, duration: 0.34, ease: 'power2.in' }, EXIT_AT + (bands.length - 1 - i) * 0.05);
});
tl.to(['.varnish', '.weave'], { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, 1.5);
tl.to(['.gilt', '.plaque'], { autoAlpha: 0, duration: 0.3 }, 1.48);

document.querySelector('.go-btn').addEventListener('click', () => {
  if (!tl || tl.isActive()) return;
  ambient.pause();
  tl.play(0);
});
tl.eventCallback('onReverseComplete', () => ambient.play());

// Way back: reverse the pass, then let the room live again. The back control
// appears with the new page; give it its own class so the gate never presses it.
{
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'again-btn';
  back.textContent = 'Return to the sitting';
  back.style.cssText =
    'position:absolute;left:7vw;bottom:6vh;z-index:21;appearance:none;background:transparent;border:1.5px solid #241708;color:#241708;font:600 13px/1 var(--sans);letter-spacing:0.08em;padding:0.7rem 1.2rem;border-radius:999px;cursor:pointer;';
  document.querySelector('.stageB').appendChild(back);
  gsap.set(back, { autoAlpha: 0 });
  tl.set(back, { autoAlpha: 1 }, SWAP_AT + 0.24);
  back.addEventListener('click', () => {
    if (tl.isActive()) return;
    tl.reverse();
  });
}
