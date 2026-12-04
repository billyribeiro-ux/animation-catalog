/**
 * Tag shuffle pill. An inline keyword badge keeps a stack of labels behind a one-line clip
 * window; every cycle it tweens its own width to fit the incoming label while the stack
 * rolls one line, so the pill morphs cleanly from one keyword to the next. The first label
 * is duplicated at the end of the stack so the wrap-around lands on an identical frame
 * before the reel snaps back invisibly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRANSITION = 0.55;  // seconds the roll and the width morph take
const HOLD = 1.15;        // seconds a label rests before the next shuffle
const FIRST_DELAY = 0.4;  // seconds of rest before the very first shuffle
const LINE = 20;          // px height of one label line
const CHROME = 51;        // glyph, gaps, padding and border around the text width
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('[data-shuffle]');
const reel = document.querySelector('[data-reel]');

reel.appendChild(reel.children[0].cloneNode(true));
const count = reel.children.length - 1;

const measurer = document.createElement('span');
measurer.className = 's-line measure';
measurer.setAttribute('aria-hidden', 'true');
document.body.appendChild(measurer);
const widths = [...reel.children]
  .slice(0, count)
  .map((line) => {
    measurer.textContent = line.textContent;
    return measurer.offsetWidth + CHROME;
  });
measurer.remove();
gsap.set(pill, { width: widths[0] });

let index = 0;
function step() {
  index = (index + 1) % (count + 1);
  gsap
    .timeline({
      onComplete() {
        if (index === count) {
          gsap.set(reel, { y: 0 });
          index = 0;
        }
        gsap.delayedCall(HOLD, step);
      },
    })
    .to(reel, { y: -index * LINE, duration: TRANSITION, ease: 'expo.inOut' }, 0)
    .to(pill, { width: widths[index % count], duration: TRANSITION, ease: 'expo.inOut' }, 0);
}
gsap.delayedCall(FIRST_DELAY, step);
