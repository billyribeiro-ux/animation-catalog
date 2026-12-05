/**
 * Sing-along bouncing ball.
 *
 * The lyrics are split into word spans once, and after the fonts are ready every
 * word's center is measured inside the lyrics block. The ball drops in above the
 * first word, then hops word to word: x travels on one tween, y traces a
 * parabola through a separate apex tween, the ball squashes on each landing, a
 * soft shadow tracks beneath it, and every word it lands on lights up with a
 * small pop. The verse loops after a breath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOP = 0.52;        // seconds per word
const BALL_LIFT = 44;    // px the ball idles above a word
const HOP_HEIGHT = 64;   // extra px at the apex of each hop
const INTRO_DROP = 0.55; // seconds for the ball to drop in
const HOLD = 1.6;        // seconds after the last word before the loop restarts
// ---------------------------------------------------------------------------------------------

const lyrics = document.querySelector('[data-lyrics]');
const ball = document.querySelector('[data-ball]');
const shadow = document.querySelector('[data-shadow]');

const words = [];
document.querySelectorAll('[data-lyric]').forEach((lineEl) => {
  const parts = lineEl.textContent.trim().split(/\s+/);
  lineEl.textContent = '';
  parts.forEach((part, i) => {
    if (i > 0) lineEl.appendChild(document.createTextNode(' '));
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = part;
    lineEl.appendChild(span);
    words.push({ el: span });
  });
});

let tl = null;
let centers = [];

function light(index) {
  const el = words[index].el;
  el.classList.add('lit');
  gsap.fromTo(el, { scale: 1.16 }, { scale: 1, duration: 0.32, ease: 'power2.out', transformOrigin: '50% 80%' });
}

function build() {
  if (tl) tl.kill();
  words.forEach(({ el }) => el.classList.remove('lit'));
  centers = words.map(({ el }) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 }));
  const first = centers[0];

  gsap.set(ball, { x: first.x, y: first.y - 180, scale: 1, autoAlpha: 0 });
  gsap.set(shadow, { x: first.x, y: first.y + 26, scaleX: 1, autoAlpha: 0 });

  tl = gsap.timeline({ repeat: -1 });
  tl.set(ball, { x: first.x, y: first.y - 180, scale: 1, autoAlpha: 1 }, 0);
  tl.to(shadow, { autoAlpha: 0.4, duration: 0.3 }, 0.1);
  tl.to(ball, { y: first.y - BALL_LIFT, duration: INTRO_DROP, ease: 'bounce.out' }, 0.12);
  tl.call(light, [0], 0.12 + INTRO_DROP);

  let t = 0.12 + INTRO_DROP;
  for (let i = 1; i < centers.length; i++) {
    const from = centers[i - 1];
    const to = centers[i];
    tl.to(ball, { x: to.x, duration: HOP, ease: 'power1.inOut' }, t);
    tl.to(ball, { y: Math.min(from.y, to.y) - BALL_LIFT - HOP_HEIGHT, duration: HOP / 2, ease: 'power2.out' }, t);
    tl.to(ball, { y: to.y - BALL_LIFT, duration: HOP / 2, ease: 'power2.in' }, t + HOP / 2);
    tl.fromTo(ball, { scaleY: 0.78, scaleX: 1.14 }, { scaleY: 1, scaleX: 1, duration: 0.22, ease: 'power2.out', immediateRender: false }, t + HOP);
    tl.to(shadow, { x: to.x, y: to.y + 26, duration: HOP, ease: 'power1.inOut' }, t);
    tl.to(shadow, { scaleX: 0.55, autoAlpha: 0.12, duration: HOP / 2, ease: 'power2.out' }, t);
    tl.to(shadow, { scaleX: 1, autoAlpha: 0.4, duration: HOP / 2, ease: 'power2.in' }, t + HOP / 2);
    tl.call(light, [i], t + HOP);
    t += HOP;
  }

  const last = centers[centers.length - 1];
  tl.to(ball, { x: last.x + 130, y: last.y - 210, autoAlpha: 0, duration: 0.85, ease: 'power2.in' }, t + 0.5);
  tl.to(shadow, { autoAlpha: 0, duration: 0.4 }, t + 0.5);
  tl.call(() => words.forEach(({ el }) => el.classList.remove('lit')), null, t + 1.45);
  tl.to({}, { duration: HOLD }, t + 1.5);
}

document.fonts.ready.then(build);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(build, 180);
});
