/**
 * Glitch block artifact swap: brief horizontal pixel-block glitches and chromatic slices flash
 * across a technical title as it swaps between two phrases.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = ['SIGNAL LOCKED', 'PHASE SHIFTED'];
const STATES = ['LOCKED', 'SHIFTED'];
const HOLD_DURATION = 1.0; // seconds each phrase holds clean
const GLITCH_DURATION = 0.65; // seconds the block artifact burst lasts
const BLOCK_COUNT = 10; // horizontal pixel-block bars per burst
// ---------------------------------------------------------------------------------------------

const main = document.querySelector('[data-main]');
const cyan = document.querySelector('[data-cyan]');
const magenta = document.querySelector('[data-magenta]');
const stateEl = document.querySelector('[data-state]');
const blocksWrap = document.querySelector('[data-blocks]');

const blocks = [];
for (let i = 0; i < BLOCK_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'block';
  blocksWrap.appendChild(el);
  blocks.push(el);
}

const colors = ['#00e5ff', '#ff2a6d', '#f0f4f8', '#07090d'];
let phraseIndex = 0;
let seed = 19;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function setPhrase(idx) {
  const text = PHRASES[idx];
  main.textContent = text;
  cyan.textContent = text;
  magenta.textContent = text;
  stateEl.textContent = STATES[idx];
}

function scatterGlitch() {
  const topA = Math.round(rand() * 55);
  const botA = Math.round(topA + 15 + rand() * 25);
  const topB = Math.round(rand() * 55);
  const botB = Math.round(topB + 15 + rand() * 25);

  gsap.set(cyan, {
    opacity: 0.9,
    x: (rand() - 0.5) * 26,
    clipPath: `inset(${topA}% 0 ${100 - botA}% 0)`,
  });
  gsap.set(magenta, {
    opacity: 0.85,
    x: (rand() - 0.5) * 26,
    clipPath: `inset(${topB}% 0 ${100 - botB}% 0)`,
  });

  blocks.forEach((b) => {
    const show = rand() > 0.35;
    gsap.set(b, {
      opacity: show ? 0.85 : 0,
      left: `${rand() * 82}%`,
      top: `${rand() * 86}%`,
      width: `${8 + rand() * 26}%`,
      height: `${4 + rand() * 14}px`,
      backgroundColor: colors[Math.floor(rand() * colors.length)],
    });
  });
}

function clearGlitch() {
  gsap.set([cyan, magenta], { opacity: 0, x: 0, clipPath: 'none' });
  gsap.set(blocks, { opacity: 0 });
}

function runCycle() {
  const steps = 8;
  const stepTime = GLITCH_DURATION / steps;
  const tl = gsap.timeline({
    onComplete: () => {
      clearGlitch();
      gsap.delayedCall(HOLD_DURATION, runCycle);
    },
  });

  for (let i = 0; i < steps; i++) {
    tl.call(() => {
      if (i === Math.floor(steps / 2)) {
        phraseIndex = (phraseIndex + 1) % PHRASES.length;
        setPhrase(phraseIndex);
      }
      scatterGlitch();
    }, null, i * stepTime);
  }
}

setPhrase(0);
gsap.delayedCall(0.35, runCycle);
