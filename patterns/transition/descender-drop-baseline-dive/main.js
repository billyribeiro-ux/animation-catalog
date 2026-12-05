/**
 * Descender drop, baseline dive. No masks: the g, y and p of the old headline grow long hooked
 * tails, and their lines are dragged off the bottom edge behind them. The new page's ascenders
 * reach up, catch, and haul its lines in from above the frame.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const TAIL_GROW = 0.22; // seconds for one tail to extend
const TAIL_START = 0.02; // the first tail starts growing
const DIVE_START = 0.18; // the first old piece starts diving
const DIVE_TIME = 0.45; // seconds for a piece to clear the frame
const DIVE_STAGGER = 0.05; // seconds between pieces letting go
const HAUL_START = 0.44; // the first new piece starts its haul from above
const HAUL_TIME = 0.5; // seconds for a piece to land
const HAUL_STAGGER = 0.05; // seconds between new pieces arriving
// ---------------------------------------------------------------------------------------------

const oldH1 = document.querySelector('[data-h1old]');
const newH1 = document.querySelector('[data-h1new]');
const trigger = document.querySelector('[data-trigger]');
const oldView = document.querySelector('[data-old]');
const newView = document.querySelector('[data-new]');

const TAIL_SVG =
  '<svg viewBox="0 0 22 54" preserveAspectRatio="none" aria-hidden="true"><path d="M15 0 C 13 16, 10 32, 3 52 L 8.5 53.5 C 14 34, 17 18, 19 2 Z" fill="currentColor"/></svg>';
const HOOK_SVG =
  '<svg viewBox="0 0 22 54" preserveAspectRatio="none" aria-hidden="true"><path d="M7 54 C 9 38, 12 22, 19 2 L 13.5 0.5 C 8 20, 5 36, 3 52 Z" fill="currentColor"/></svg>';

let tl = null;

document.fonts.ready.then(() => {
  const oldSplit = SplitText.create(oldH1, { type: 'lines,chars' });
  const newSplit = SplitText.create(newH1, { type: 'lines,chars' });
  gsap.set(oldSplit.chars, { position: 'relative' });
  gsap.set(newSplit.chars, { position: 'relative' });

  const tails = [];
  oldSplit.chars.forEach((ch) => {
    if ('gypjq'.includes(ch.textContent)) {
      const tail = document.createElement('span');
      tail.className = 'tail';
      tail.innerHTML = TAIL_SVG;
      ch.appendChild(tail);
      tails.push(tail);
    }
  });
  const hooks = [];
  newSplit.chars.forEach((ch) => {
    if ('htlkbdf'.includes(ch.textContent)) {
      const hook = document.createElement('span');
      hook.className = 'hook';
      hook.innerHTML = HOOK_SVG;
      ch.appendChild(hook);
      hooks.push(hook);
    }
  });

  gsap.set(tails, { scaleY: 0, transformOrigin: '50% 0%' });
  gsap.set(hooks, { scaleY: 0, transformOrigin: '50% 100%' });

  const oldPieces = [
    oldView, // the section itself dives first, taking its cream ground with it
    oldView.querySelector('.kicker'),
    ...oldSplit.lines,
    oldView.querySelector('.lede'),
    oldView.querySelector('.fig'),
    oldView.querySelector('.foot'),
  ];
  const newPieces = [
    newView.querySelector('.kicker'),
    ...newSplit.lines,
    newView.querySelector('.fig'),
    newView.querySelector('.lede'),
    newView.querySelector('.foot'),
  ];

  gsap.set(newPieces, { y: () => -window.innerHeight * 1.25 });

  tl = gsap.timeline({ paused: true });
  tails.forEach((tail, i) =>
    tl.fromTo(tail, { scaleY: 0 }, { scaleY: 1, duration: TAIL_GROW, ease: 'back.out(1.8)' }, TAIL_START + i * 0.045)
  );
  oldPieces.forEach((el, i) =>
    tl.to(el, { y: () => window.innerHeight * 1.3, duration: DIVE_TIME, ease: 'power3.in' }, DIVE_START + i * DIVE_STAGGER)
  );
  newPieces.forEach((el, i) =>
    tl.fromTo(
      el,
      { y: () => -window.innerHeight * 1.25 },
      { y: 0, duration: HAUL_TIME, ease: 'power3.out' },
      HAUL_START + i * HAUL_STAGGER
    )
  );
  hooks.forEach((hook, i) => {
    tl.fromTo(hook, { scaleY: 0 }, { scaleY: 1, duration: 0.15, ease: 'back.out(2)' }, HAUL_START + i * 0.04);
    tl.to(hook, { autoAlpha: 0, duration: 0.12 }, HAUL_START + 0.3 + i * 0.03);
  });
});

let playing = false;
trigger.addEventListener('click', () => {
  if (!tl || playing || tl.isActive()) return;
  playing = true;
  tl.restart();
  tl.eventCallback('onComplete', () => {
    playing = false;
    trigger.textContent = 'Drop the baseline again';
  });
});
