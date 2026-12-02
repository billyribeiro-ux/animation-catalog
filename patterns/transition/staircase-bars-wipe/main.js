/**
 * Staircase bars wipe: six staggered horizontal bars sweep across the viewport like a
 * staircase while a synchronized stepped clip-path reveals the incoming scene behind the
 * midpoint of every bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 6; // number of staggered horizontal bars forming the staircase
const BAR_WIDTH_VW = 54; // width of each sweeping bar as a percentage of viewport width
const BAR_DURATION = 1.7; // seconds for a single bar to cross from left edge to right edge
const STAGGER = 0.14; // seconds delaying each lower bar to create the staircase step
const EASE = 'power2.inOut'; // sweep easing curve
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const barsLayer = document.querySelector('[data-bars]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const bars = [];
const barProgress = new Array(BAR_COUNT).fill(0);

for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'stair-bar';
  bar.style.top = `${(i / BAR_COUNT) * 100}%`;
  bar.style.height = `calc(${100 / BAR_COUNT}% + 1.5px)`;
  bar.style.width = `${BAR_WIDTH_VW}vw`;
  bar.textContent = String(i + 1).padStart(2, '0');
  gsap.set(bar, { x: `${-BAR_WIDTH_VW - 4}vw` });
  barsLayer.appendChild(bar);
  bars.push(bar);
}

let activeIndex = 0;
let timeline = null;

function applyStaircaseClip(element) {
  const points = ['0% 0%'];
  for (let i = 0; i < BAR_COUNT; i++) {
    const yTop = (i / BAR_COUNT) * 100;
    const yBot = ((i + 1) / BAR_COUNT) * 100;
    // Bar left travels from -BAR_WIDTH_VW to 100; bar center sits right over the seam.
    const barLeft = -BAR_WIDTH_VW + barProgress[i] * (100 + BAR_WIDTH_VW);
    const seam = Math.max(0, Math.min(100, barLeft + BAR_WIDTH_VW * 0.5));
    points.push(`${seam.toFixed(2)}% ${yTop.toFixed(2)}%`);
    points.push(`${seam.toFixed(2)}% ${yBot.toFixed(2)}%`);
  }
  points.push('0% 100%');
  element.style.clipPath = `polygon(${points.join(', ')})`;
}

function wipeTo(nextIndex) {
  if (timeline) timeline.kill();

  const outgoing = scenes[activeIndex];
  const incoming = scenes[nextIndex];
  const warmBars = nextIndex === 0;

  outgoing.style.zIndex = '2';
  outgoing.style.clipPath = 'none';
  incoming.style.zIndex = '5';
  barProgress.fill(0);
  applyStaircaseClip(incoming);

  bars.forEach((bar) => {
    bar.classList.toggle('stair-bar--warm', warmBars);
    gsap.set(bar, { x: `${-BAR_WIDTH_VW}vw` });
  });

  timeline = gsap.timeline({
    onUpdate() {
      applyStaircaseClip(incoming);
      if (timeline.progress() > 0.52) {
        document.body.classList.toggle('is-chroma', nextIndex === 1);
      }
    },
    onComplete() {
      activeIndex = nextIndex;
      incoming.style.clipPath = 'none';
      incoming.style.zIndex = '2';
      outgoing.style.zIndex = '1';
      document.body.classList.toggle('is-chroma', activeIndex === 1);
      label.textContent = activeIndex === 0 ? 'Wipe to Chroma Index' : 'Wipe to Swiss Grid';
      timeline = null;
    },
  });

  bars.forEach((bar, i) => {
    const proxy = { t: 0 };
    timeline.to(proxy, {
      t: 1,
      duration: BAR_DURATION,
      ease: EASE,
      onUpdate() {
        barProgress[i] = proxy.t;
        const leftVw = -BAR_WIDTH_VW + proxy.t * (102 + BAR_WIDTH_VW);
        gsap.set(bar, { x: `${leftVw.toFixed(2)}vw` });
      },
    }, i * STAGGER);
  });
}

trigger.addEventListener('click', () => {
  wipeTo(1 - activeIndex);
});
