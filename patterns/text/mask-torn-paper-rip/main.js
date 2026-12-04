/**
 * Torn paper rip. The kraft cover is four full-viewport layers (paper and fibre shadow for
 * each half) shaped by clip-path polygons along a jagged tear line. A click sends the tear
 * front across the page; behind it the halves separate, exposing the feature spread below.
 * "Fold it back" reverses the same timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds the rip takes to cross the page
const TEETH = 64; // columns used to build the jagged rip line
const MAX_GAP = 30; // how far the halves separate, in vh
const TOOTH = 3.4; // jagged amplitude of the rip line, in vh
const SEED = 20261109;
// ---------------------------------------------------------------------------------------------

const els = {
  topF: document.querySelector('[data-fiber-top]'),
  top: document.querySelector('[data-paper-top]'),
  botF: document.querySelector('[data-fiber-bot]'),
  bot: document.querySelector('[data-paper-bot]'),
};
const tearBtn = document.querySelector('[data-tear]');
const resetBtn = document.querySelector('[data-reset]');

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rng = makeRng(SEED);

// Smooth random walk for the tooth profile, so the tear looks hand-pulled, not saw-toothed.
const tooth = [0];
for (let i = 1; i <= TEETH; i++) {
  tooth.push(Math.max(-1, Math.min(1, tooth[i - 1] + (rng() - 0.5) * 0.55)));
}
const jitter = tooth.map((v) => v * TOOTH);
const midAt = (i) =>
  50 +
  6 * Math.sin((i / TEETH) * Math.PI * 2.2 + 0.8) +
  2.6 * Math.sin((i / TEETH) * Math.PI * 5.1 + 2.2);

// 0 while the front has not reached column i, rising to 1 just behind it.
function openAt(i, p) {
  const d = p * 1.12 - i / TEETH;
  if (d <= 0) return 0;
  const s = Math.min(1, d * 5.5);
  return s * s * (3 - 2 * s);
}

const fmt = (v) => v.toFixed(2);
const state = { p: 0 };

function polygon(points) {
  return `polygon(${points.join(',')})`;
}

function apply() {
  const p = state.p;
  const top = ['0% 0vh'];
  const topF = ['0% 0vh'];
  const bot = ['0% 100vh'];
  const botF = ['0% 100vh'];
  for (let i = 0; i <= TEETH; i++) {
    const x = `${(((i / TEETH) * 100)).toFixed(2)}%`;
    const open = openAt(i, p);
    const base = midAt(i) + jitter[i];
    const half = open * MAX_GAP * 0.5;
    const fibre = 0.9 * open;
    const yTop = base - half + 0.12; // small overlap keeps the closed seam seamless
    const yBot = base + half;
    top.push(`${x} ${fmt(yTop)}vh`);
    topF.push(`${x} ${fmt(yTop + fibre)}vh`);
    bot.push(`${x} ${fmt(yBot)}vh`);
    botF.push(`${x} ${fmt(yBot - fibre)}vh`);
  }
  top.push('100% 0vh');
  topF.push('100% 0vh');
  bot.push('100% 100vh');
  botF.push('100% 100vh');
  els.top.style.clipPath = polygon(top);
  els.topF.style.clipPath = polygon(topF);
  els.bot.style.clipPath = polygon(bot);
  els.botF.style.clipPath = polygon(botF);
  els.top.style.transformOrigin = '50% 0%';
  els.top.style.transform = `translateY(${(-p * 0.9).toFixed(2)}vh) rotate(${(-p * 0.5).toFixed(2)}deg)`;
  els.bot.style.transformOrigin = '50% 100%';
  els.bot.style.transform = `translateY(${(p * 0.8).toFixed(2)}vh) rotate(${(p * 0.4).toFixed(2)}deg)`;
}

apply();

const tl = gsap.timeline({ paused: true });
tl.to(state, { p: 1, duration: DURATION, ease: 'power1.inOut', onUpdate: apply });
tl.eventCallback('onComplete', () => gsap.to(resetBtn, { autoAlpha: 1, duration: 0.3 }));
tl.eventCallback('onReverseComplete', () => gsap.set(resetBtn, { autoAlpha: 0 }));

tearBtn.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.play();
});
resetBtn.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
