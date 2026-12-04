/**
 * Tab panels swap through a soft focus pull: the outgoing view blurs, settles back in
 * scale and fades while the incoming one starts slightly large and blurred, then
 * sharpens into place. One stage, absolutely stacked panels, GSAP drives both sides.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_TIME = 1.0; // seconds the outgoing panel takes to soften away
const IN_TIME = 1.9; // seconds the incoming panel takes to sharpen
const OVERLAP = 0.45; // share of OUT_TIME before the incoming panel starts
const BLUR = 14; // px of blur at the softest point of the swap
const OUT_SCALE = 0.955; // scale the outgoing panel settles toward
const IN_SCALE = 1.05; // scale the incoming panel starts from
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const panels = tabs.map((tab) => document.querySelector(`[data-panel="${tab.dataset.tab}"]`));
let current = 0;
let busy = false;

function select(next) {
  if (next === current || busy) return;
  busy = true;
  tabs[current].classList.remove('is-active');
  tabs[next].classList.add('is-active');
  const out = panels[current];
  const inn = panels[next];
  current = next;

  gsap.to(out, {
    autoAlpha: 0,
    scale: OUT_SCALE,
    filter: `blur(${BLUR}px)`,
    duration: OUT_TIME,
    ease: 'power2.in',
  });
  gsap.fromTo(
    inn,
    { autoAlpha: 0, scale: IN_SCALE, filter: `blur(${BLUR}px)` },
    {
      autoAlpha: 1,
      scale: 1,
      filter: 'blur(0px)',
      duration: IN_TIME,
      delay: OUT_TIME * OVERLAP,
      ease: 'power1.inOut',
      onComplete: () => {
        busy = false;
      },
    }
  );
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
