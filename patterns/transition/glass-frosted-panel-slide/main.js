/**
 * Glass frosted panel slide transition.
 * A translucent frosted-glass vertical panel glides across the viewport while a synchronized
 * clip-path uncovers the incoming view crisply behind its trailing edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the frosted panel to sweep across the screen
const PANEL_WIDTH_VW = 24; // width of the frosted-glass divider panel in viewport width units
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const panel = document.querySelector('[data-panel]');

panel.style.width = `${PANEL_WIDTH_VW}vw`;

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const fromScene = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const toScene = scenes[nextIndex];

  const width = window.innerWidth;
  const panelW = (PANEL_WIDTH_VW / 100) * width;
  const startX = -panelW - 8;
  const endX = width + 8;

  toScene.classList.add('is-incoming');
  toScene.style.clipPath = 'inset(0 100% 0 0)';

  panel.style.visibility = 'visible';
  gsap.set(panel, { x: startX });

  const state = { progress: 0 };

  const tl = gsap.timeline({
    onUpdate() {
      const x = startX + (endX - startX) * state.progress;
      gsap.set(panel, { x });
      // Reveal edge tracks the center of the frosted panel so the incoming view emerges crisp behind it
      const seamPx = Math.max(0, Math.min(width, x + panelW * 0.45));
      const rightInset = ((width - seamPx) / width) * 100;
      toScene.style.clipPath = `inset(0 ${rightInset.toFixed(2)}% 0 0)`;
    },
    onComplete() {
      fromScene.classList.remove('is-base');
      toScene.classList.remove('is-incoming');
      toScene.classList.add('is-base');
      toScene.style.clipPath = '';
      panel.style.visibility = 'hidden';
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(state, { progress: 1, duration: DURATION, ease: EASE }, 0);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
