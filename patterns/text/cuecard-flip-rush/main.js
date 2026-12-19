/**
 * Cue-card flip rush. A floor deck of six giant hand-lettered cue cards sits on a fanned
 * stack; a repeating GSAP timeline flips the top card away in a whoosh every 1.4 seconds —
 * tumble, motion smear, swoosh streaks — while the next ink line settles on the stack. The
 * take counter, card count and ticking time code are derived from the same timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINES = ['QUIET ON SET', 'IN THREE, TWO —', 'WELCOME BACK', 'THE WEATHER, KARA?', 'SNOW, THEN CLEAR', 'AND… WE’RE LIVE'];
const FIRST_FLIP = 0.75; // seconds before the first card flies
const FLIP_EVERY = 1.4; // seconds between flips
const WHOOSH = 0.4; // seconds of the tumbling whoosh
const OFF = 0.32; // seconds flying off past the lens
const TAIL = 1.15; // seconds the last line holds before the deck cycles
const SMEAR = 0.055; // px of blur per degree of tumble
// ---------------------------------------------------------------------------------------------

const front = document.querySelector('[data-front]');
const flyer = document.querySelector('[data-flyer]');
const lineEl = document.querySelector('[data-line]');
const cueEl = document.querySelector('[data-cue]');
const fanA = document.querySelector('[data-fan-a]');
const fanB = document.querySelector('[data-fan-b]');
const swoosh1 = document.querySelector('[data-sw1]');
const swoosh2 = document.querySelector('[data-sw2]');
const readEl = document.querySelector('[data-read]');

let idx = 0;
let take = 12;

function setCardText(k) {
  lineEl.textContent = LINES[k];
  cueEl.textContent = '№ ' + String(k + 1).padStart(2, '0');
}
setCardText(0);

function blurFlyer() {
  const rx = Math.abs(Number(gsap.getProperty(flyer, 'rotationX')));
  const b = Math.min(9, 2 + rx * SMEAR);
  flyer.style.filter = b < 0.3 ? 'none' : `blur(${b.toFixed(1)}px)`;
}

function beginFlip() {
  const r = Number(gsap.getProperty(front, 'rotation'));
  flyer.innerHTML = front.innerHTML;
  gsap.set(flyer, { rotation: r });
  idx = (idx + 1) % LINES.length;
  setCardText(idx);
  gsap.set(front, { rotation: gsap.utils.random(-1.3, 1.3) });
}

function rejigFans() {
  gsap.set(fanA, { rotation: gsap.utils.random(-3.6, -1.6), x: gsap.utils.random(-20, -9), y: gsap.utils.random(3, 9) });
  gsap.set(fanB, { rotation: gsap.utils.random(1.4, 3.2), x: gsap.utils.random(8, 18), y: gsap.utils.random(2, 7) });
}
rejigFans();

const hold = { v: 0 };
const tl = gsap.timeline({
  repeat: -1,
  onRepeat() {
    take += 1;
  },
});
LINES.forEach((_, k) => {
  const at = FIRST_FLIP + k * FLIP_EVERY;
  tl.call(beginFlip, null, at);
  tl.set(flyer, { x: 0, y: 0, scale: 1, rotationX: 0, autoAlpha: 1, filter: 'blur(0px)' }, at + 0.001);
  tl.to(flyer, { rotationX: -98, y: -110, x: 46, duration: WHOOSH, ease: 'power2.in', onUpdate: blurFlyer }, at + 0.001);
  tl.to(flyer, { rotationX: -128, y: -390, x: 215, scale: 1.3, autoAlpha: 0, duration: OFF, ease: 'power1.in', onUpdate: blurFlyer }, at + 0.001 + WHOOSH);
  tl.fromTo(front, { scale: 0.982, y: 7 }, { scale: 1, y: 0, duration: 0.34, ease: 'power2.out', immediateRender: false }, at + 0.06);
  tl.fromTo(swoosh1, { autoAlpha: 0 }, { autoAlpha: 0.9, duration: 0.1, immediateRender: false }, at + 0.1);
  tl.to(swoosh1, { autoAlpha: 0, duration: 0.2 }, at + 0.26);
  tl.fromTo(swoosh2, { autoAlpha: 0 }, { autoAlpha: 0.85, duration: 0.1, immediateRender: false }, at + 0.16);
  tl.to(swoosh2, { autoAlpha: 0, duration: 0.2 }, at + 0.34);
  tl.call(rejigFans, null, at + 0.3);
});
tl.to(hold, { v: 1, duration: TAIL, ease: 'none' }, FIRST_FLIP + LINES.length * FLIP_EVERY + WHOOSH + OFF);

let lastLine = '';
gsap.ticker.add(() => {
  const t = tl.time();
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  const d = Math.floor((t % 1) * 10);
  const line = `TAKE ${take} · CARD ${String(idx + 1).padStart(2, '0')}/${String(LINES.length).padStart(2, '0')} · ${mm}:${ss}.${d}`;
  if (line !== lastLine) {
    readEl.textContent = line;
    lastLine = line;
  }
});
