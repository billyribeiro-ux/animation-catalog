/**
 * Tape splice block join. Two tape ends lie on the splicing block rails: the outgoing side-A
 * master and the incoming side-B leader. On click a razor arm drops, cuts the master at 45
 * degrees, the side-B leader butts flush against the fresh diagonal, a strip of splicing tape
 * presses the join, and playback resumes: the strip unrolls into the full incoming page while
 * the transport flips to PLAY. One paused timeline plays on the trigger; the reset button on
 * the new page re-arms it. The joint position (58vw) is baked into the CSS clip-patches.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RAZOR_AT = 0.05; // seconds after the click the razor starts to drop
const BUTT_START = 0.52; // seconds after the click the leader starts moving
const BUTT_TRAVEL = -16; // vw the leader travels to seat against the cut
const BUTT_DURATION = 0.42; // seconds the butt move takes
const PATCH_AT = 0.78; // seconds after the click the splicing tape drops
const PLAYBACK = 1.5; // seconds after the click playback resumes
// ---------------------------------------------------------------------------------------------

const razor = document.querySelector('[data-razor]');
const razorMount = document.querySelector('.razor-mount');
const sideA = document.querySelector('[data-side-a]');
const incoming = document.querySelector('[data-incoming]');
const seam = document.querySelector('[data-seam]');
const flash = document.querySelector('[data-flash]');
const patch = document.querySelector('[data-patch]');
const strip = document.querySelector('[data-strip]');
const sideB = document.querySelector('[data-side-b]');
const ticket = document.querySelector('[data-ticket]');
const lamp = document.querySelector('[data-lamp]');
const transportLabel = document.querySelector('[data-transport-label]');
const counterEl = document.querySelector('[data-counter]');
const resetBtn = document.querySelector('[data-reset]');

const counter = { v: 221 };
const writeCounter = () => {
  const total = Math.floor(counter.v);
  const minutes = String(Math.floor(total / 60)).padStart(2, '0');
  const seconds = String(total % 60).padStart(2, '0');
  counterEl.textContent = `00:${minutes}:${seconds}`;
};

const startState = () => {
  counter.v = 221;
  writeCounter();
  gsap.set(razor, { rotation: 6, y: '0vh', x: '0vw', autoAlpha: 1 });
  gsap.set(razorMount, { autoAlpha: 1 });
  gsap.set(sideA, { autoAlpha: 1, clipPath: 'polygon(0 0, 58vw 0, 58vw 100%, 0 100%)' });
  gsap.set(incoming, { x: '0vw', autoAlpha: 1 });
  gsap.set(seam, { autoAlpha: 0 });
  gsap.set(flash, { autoAlpha: 0 });
  gsap.set(patch, { y: '-30vh', autoAlpha: 0, scaleY: 1.35 });
  gsap.set(ticket, { autoAlpha: 1 });
  gsap.set(strip, { top: '42vh', height: '20vh' });
  gsap.set(sideB, { autoAlpha: 0 });
  lamp.classList.remove('is-play');
  transportLabel.textContent = 'STOP';
};

let timeline = null;
const buildTimeline = () => {
  timeline = gsap.timeline({ paused: true });
  timeline
    .to(razor, { rotation: 31, y: '7vh', duration: 0.34, ease: 'power2.in' }, RAZOR_AT)
    .to(sideA, { clipPath: 'polygon(0 0, calc(58vw - 20vh) 0, 58vw 100%, 0 100%)', duration: 0.12, ease: 'none' }, 0.42)
    .to(flash, { autoAlpha: 0.95, duration: 0.06, ease: 'none' }, 0.4)
    .to(flash, { autoAlpha: 0, duration: 0.16, ease: 'none' }, 0.48)
    .to(incoming, { x: `${BUTT_TRAVEL}vw`, duration: BUTT_DURATION, ease: 'power2.out' }, BUTT_START)
    .to(razor, { rotation: -10, y: '-4vh', x: '+=7vw', autoAlpha: 0, duration: 0.32, ease: 'power1.out' }, 0.82)
    .to(razorMount, { autoAlpha: 0, duration: 0.26, ease: 'none' }, 0.85)
    .to(seam, { autoAlpha: 1, duration: 0.22, ease: 'none' }, 0.56)
    .to(patch, { y: '0vh', duration: 0.18, ease: 'power2.in' }, PATCH_AT)
    .to(patch, { autoAlpha: 0.85, duration: 0.16, ease: 'none' }, PATCH_AT)
    .to(patch, { scaleY: 1, duration: 0.14, ease: 'power3.out' }, 0.94)
    .add(() => {
      lamp.classList.add('is-play');
      transportLabel.textContent = 'PLAY';
    }, 1.48)
    .to(counter, { v: 227.9, duration: 0.45, ease: 'none', onUpdate: writeCounter }, 1.5)
    .to(strip, { top: '-2vh', height: '106vh', duration: 0.46, ease: 'power2.inOut' }, PLAYBACK)
    .to(sideA, { autoAlpha: 0, duration: 0.16, ease: 'none' }, 1.52)
    .to(incoming, { autoAlpha: 0, duration: 0.18, ease: 'none' }, 1.55)
    .to(sideB, { autoAlpha: 1, duration: 0.26, ease: 'none' }, 1.57)
    .to(patch, { autoAlpha: 0, duration: 0.22, ease: 'none' }, 1.62)
    .to(seam, { autoAlpha: 0, duration: 0.22, ease: 'none' }, 1.66)
    .to(ticket, { autoAlpha: 0, duration: 0.25, ease: 'none' }, 1.6);
};

document.querySelector('.splice-trigger').addEventListener('click', () => {
  if (!timeline.isActive()) timeline.play(0);
});
resetBtn.addEventListener('click', () => {
  startState();
  buildTimeline();
});

startState();
buildTimeline();
