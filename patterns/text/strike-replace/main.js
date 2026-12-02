/**
 * Strike replace: a hero headline keeps one slot for a word. The seated word is struck out
 * left to right, then the whole stack of candidate words rolls up inside the clipped slot so
 * the struck word leaves with its line and the next candidate arrives clean. The list ends
 * with a duplicate of the first word so the roll can wrap invisibly, and the timeline repeats.
 * Every tween sits at an explicit time; holds come from the position math, not spacer tweens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['forgettable', 'timid', 'generic', 'clear'];
const HOLD = 0.7; // seconds a word sits before it is struck
const STRIKE = 0.35; // seconds the strike line takes to cross the word
const SWITCH = 0.6; // seconds the roll to the next word takes
const INK = '#f0ede4';
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('[data-slot]');
const stack = document.querySelector('[data-stack]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let timeline = null;

function build() {
  if (timeline) timeline.kill();
  stack.innerHTML = '';
  const labels = [...WORDS, WORDS[0]];
  const lines = labels.map((text) => {
    const word = document.createElement('span');
    word.className = 'word';
    word.textContent = text;
    word.style.color = INK;
    const line = document.createElement('span');
    line.className = 'line';
    word.appendChild(line);
    stack.appendChild(word);
    return line;
  });

  const step = labels.length ? stack.children[0].offsetHeight : 0;
  gsap.set(stack, { y: 0 });
  gsap.set(lines, { scaleX: 0, transformOrigin: '0% 50%' });

  timeline = gsap.timeline({ repeat: -1, defaults: { ease: 'power3.inOut' } });
  let at = 0;
  labels.forEach((label, index) => {
    at += HOLD;
    timeline.fromTo(
      lines[index],
      { scaleX: 0 },
      { scaleX: 1, duration: STRIKE, ease: 'power2.inOut', immediateRender: false },
      at
    );
    at += STRIKE;
    if (index < labels.length - 1) {
      timeline.to(stack, { y: -(index + 1) * step, duration: SWITCH }, at);
      at += SWITCH;
    } else {
      // The last label is a duplicate of the first: the roll ends in identical pixels,
      // so snapping the stack home is invisible.
      timeline.set(stack, { y: 0 }, at);
    }
  });
}

if (reduced) {
  // A person who asked for less motion gets the first candidate, seated, with no strikes.
  const word = document.createElement('span');
  word.className = 'word';
  word.textContent = WORDS[0];
  word.style.color = INK;
  stack.appendChild(word);
} else {
  document.fonts.ready.then(() => {
    build();
    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(build);
    });
  });
}
