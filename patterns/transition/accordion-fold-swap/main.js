/**
 * Accordion fold swap: four hinged vertical brochure panels fold inward along three exact
 * vertical creases in 3D perspective, swap content while creased, and unfold flat again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_COUNT = 4; // four vertical panels joined along three vertical creases
const MAX_FOLD_ANGLE = 68; // peak fold angle in degrees so creases stay boldly legible
const DURATION = 2.55; // total seconds to fold inward, swap spreads, and unfold flat
const FOLD_EASE = 'power2.inOut'; // folding curve
const UNFOLD_EASE = 'power2.out'; // unfolding settle curve
// ---------------------------------------------------------------------------------------------

const brochure = document.querySelector('[data-brochure]');
const templates = [
  document.querySelector('#tpl-spread-0'),
  document.querySelector('#tpl-spread-1'),
];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const panels = [];
const printsA = [];
const printsB = [];
const shades = [];

for (let i = 0; i < PANEL_COUNT; i++) {
  const panel = document.createElement('div');
  panel.className = 'fold-panel';
  panel.dataset.dir = i % 2 === 0 ? 'in' : 'out';

  const printA = document.createElement('div');
  printA.className = 'fold-print';
  printA.appendChild(templates[0].content.cloneNode(true));

  const printB = document.createElement('div');
  printB.className = 'fold-print';
  printB.style.opacity = '0';
  printB.appendChild(templates[1].content.cloneNode(true));

  const shade = document.createElement('div');
  shade.className = 'fold-shade';

  panel.append(printA, printB, shade);
  brochure.appendChild(panel);

  panels.push(panel);
  printsA.push(printA);
  printsB.push(printB);
  shades.push(shade);
}

let activeIndex = 0;
let currentAngle = 0;
let timeline = null;

function layoutPanels(angleDeg) {
  currentAngle = angleDeg;
  const vw = window.innerWidth;
  const panelW = vw / PANEL_COUNT;
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const foldedWidth = PANEL_COUNT * panelW * cosA;
  const startX = (vw - foldedWidth) * 0.5;
  const shadeOpacity = Math.min(1, sinA * 1.05);

  for (let i = 0; i < PANEL_COUNT; i++) {
    const even = i % 2 === 0;
    const x = startX + i * panelW * cosA;
    const z = even ? 0 : -panelW * sinA;
    const rotY = even ? angleDeg : -angleDeg;

    panels[i].style.width = `${(panelW + 0.6).toFixed(2)}px`;
    panels[i].style.transform = `translate3d(${x.toFixed(2)}px, 0px, ${z.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg)`;
    printsA[i].style.left = `${(-i * panelW).toFixed(2)}px`;
    printsB[i].style.left = `${(-i * panelW).toFixed(2)}px`;
    shades[i].style.opacity = shadeOpacity.toFixed(3);
  }
}

layoutPanels(0);

function foldSwapTo(nextIndex) {
  if (timeline) timeline.kill();

  const foldProxy = { angle: currentAngle };
  const mixProxy = { b: activeIndex === 1 ? 1 : 0 };
  const targetB = nextIndex === 1 ? 1 : 0;

  const foldTime = DURATION * 0.44;
  const swapStart = DURATION * 0.36;
  const swapDur = DURATION * 0.24;
  const unfoldStart = DURATION * 0.56;
  const unfoldTime = DURATION - unfoldStart;

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      layoutPanels(0);
      document.body.classList.toggle('is-slate', activeIndex === 1);
      label.textContent = activeIndex === 0 ? 'Fold to Maritime Edition' : 'Fold to Terracotta Edition';
      timeline = null;
    },
  });

  timeline
    .to(foldProxy, {
      angle: MAX_FOLD_ANGLE,
      duration: foldTime,
      ease: FOLD_EASE,
      onUpdate() {
        layoutPanels(foldProxy.angle);
      },
    }, 0)
    .to(mixProxy, {
      b: targetB,
      duration: swapDur,
      ease: 'sine.inOut',
      onUpdate() {
        const bVal = mixProxy.b;
        const aVal = 1 - bVal;
        for (let i = 0; i < PANEL_COUNT; i++) {
          printsA[i].style.opacity = aVal.toFixed(3);
          printsB[i].style.opacity = bVal.toFixed(3);
        }
        document.body.classList.toggle('is-slate', bVal > 0.5);
      },
    }, swapStart)
    .to(foldProxy, {
      angle: 0,
      duration: unfoldTime,
      ease: UNFOLD_EASE,
      onUpdate() {
        layoutPanels(foldProxy.angle);
      },
    }, unfoldStart);
}

trigger.addEventListener('click', () => {
  foldSwapTo(1 - activeIndex);
});

window.addEventListener('resize', () => {
  layoutPanels(currentAngle);
});
