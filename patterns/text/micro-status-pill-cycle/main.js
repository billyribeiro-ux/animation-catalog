/**
 * Status pill cycle. The badge keeps a stack of phrases behind a one-line clip window and
 * rolls the stack one line each cycle while the pill's width tweens to fit the incoming
 * phrase and the status dot crossfades to its tone. The first phrase is duplicated at the
 * end of the stack so the wrap-around roll lands on an identical frame before the reel
 * snaps back invisibly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  { text: 'All systems nominal', tone: '#2fa36b' },
  { text: 'Deploying build 4211', tone: '#e5a50a' },
  { text: 'Queues draining · 3 regions left', tone: '#3d6bf5' },
  { text: 'Failover drill at 15:00 UTC', tone: '#7a5af5' },
];
const TRANSITION = 0.55; // seconds the roll, the width change and the dot fade take
const HOLD = 1.15;       // seconds a phrase rests before the next roll
const FIRST_DELAY = 0.45; // seconds of rest before the very first roll
const LINE = 20;         // px height of one phrase line
const CHROME = 48;       // dot, gaps, padding and border around the text
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('[data-pill]');
const reel = document.querySelector('[data-reel]');
const dot = document.querySelector('[data-dot]');
const clock = document.querySelector('[data-clock]');

reel.appendChild(reel.children[0].cloneNode(true));
const count = PHRASES.length;

const measurer = document.createElement('span');
measurer.className = 'phrase measure';
measurer.setAttribute('aria-hidden', 'true');
document.body.appendChild(measurer);
const widths = PHRASES.map((phrase) => {
  measurer.textContent = phrase.text;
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
    .to(reel, { y: -index * LINE, duration: TRANSITION, ease: 'power3.inOut' }, 0)
    .to(pill, { width: widths[index % count], duration: TRANSITION, ease: 'power3.inOut' }, 0)
    .to(dot, { backgroundColor: PHRASES[index % count].tone, duration: TRANSITION }, 0);
}
gsap.delayedCall(FIRST_DELAY, step);

const pad = (value) => String(value).padStart(2, '0');
function tick() {
  const now = new Date();
  clock.textContent = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())} UTC`;
}
tick();
setInterval(tick, 1000);
