/**
 * Louver diagonal tilt swap.
 *
 * Mounts six wide vertical 3D louvers inside a diagonally rotated deck with counter-rotated
 * view clones on their front and back faces, then flips all six blades 180 degrees in a crisp
 * staggered diagonal wave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOUVER_COUNT = 6; // number of wide diagonal louvers spanning the viewport
const TILT_DEG = -18; // diagonal tilt angle of the louver axis in degrees
const BLADE_DURATION = 1.25; // seconds for one louver blade to flip 180 degrees
const STAGGER = 0.16; // seconds between successive louver blades
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const louverLayer = document.querySelector('[data-louvers]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Tilt Diagonal Louvers', 'Return to Mode A'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  louverLayer.style.visibility = 'hidden';
  louverLayer.innerHTML = '';
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function makeCounterClone(viewEl, offsetX, offsetY, stageW, stageH) {
  const wrap = document.createElement('div');
  wrap.className = 'counter-wrap';
  wrap.style.left = `${offsetX}px`;
  wrap.style.top = `${offsetY}px`;
  wrap.style.transform = `rotate(${-TILT_DEG}deg)`;

  const clone = viewEl.cloneNode(true);
  clone.removeAttribute('data-view');
  clone.style.position = 'absolute';
  clone.style.left = `${-stageW * 0.5}px`;
  clone.style.top = `${-stageH * 0.5}px`;
  clone.style.width = `${stageW}px`;
  clone.style.height = `${stageH}px`;
  clone.style.opacity = '1';
  clone.style.visibility = 'visible';

  wrap.appendChild(clone);
  return wrap;
}

function buildLouvers(outgoingEl, incomingEl) {
  const stageW = stage.clientWidth;
  const stageH = stage.clientHeight;
  const rad = Math.abs(TILT_DEG) * (Math.PI / 180);
  const deckW = stageW * Math.cos(rad) + stageH * Math.sin(rad) + 16;
  const deckH = stageW * Math.sin(rad) + stageH * Math.cos(rad) + 16;
  const stripW = deckW / LOUVER_COUNT;

  louverLayer.innerHTML = '';
  const deck = document.createElement('div');
  deck.className = 'louver-deck';
  deck.style.width = `${deckW}px`;
  deck.style.height = `${deckH}px`;
  deck.style.transform = `translate(-50%, -50%) rotate(${TILT_DEG}deg)`;

  const blades = [];
  for (let i = 0; i < LOUVER_COUNT; i++) {
    const leftPx = i * stripW;
    const centerOffsetX = deckW * 0.5 - leftPx;
    const centerOffsetY = deckH * 0.5;

    const louver = document.createElement('div');
    louver.className = 'louver';
    louver.style.left = `${leftPx}px`;
    louver.style.width = `${stripW + 1}px`;

    const inner = document.createElement('div');
    inner.className = 'louver-inner';

    const front = document.createElement('div');
    front.className = 'louver-face louver-front';
    front.appendChild(makeCounterClone(outgoingEl, centerOffsetX, centerOffsetY, stageW, stageH));

    const back = document.createElement('div');
    back.className = 'louver-face louver-back';
    back.appendChild(makeCounterClone(incomingEl, centerOffsetX, centerOffsetY, stageW, stageH));

    inner.appendChild(front);
    inner.appendChild(back);
    louver.appendChild(inner);
    deck.appendChild(louver);
    blades.push(inner);
  }

  louverLayer.appendChild(deck);
  return blades;
}

function flipLouvers() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const blades = buildLouvers(outgoing, incoming);

  louverLayer.style.visibility = 'visible';
  gsap.set(outgoing, { autoAlpha: 0 });
  gsap.set(incoming, { autoAlpha: 0 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  timeline.to(
    blades,
    {
      rotationY: 180,
      duration: BLADE_DURATION,
      stagger: STAGGER,
      ease: EASE,
    },
    0
  );

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', flipLouvers);
window.addEventListener('resize', () => {
  if (!timeline || !timeline.isActive()) setResting(activeIndex);
});
