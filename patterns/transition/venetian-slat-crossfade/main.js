/**
 * Venetian slat crossfade: horizontal slats clipped from both views shift in alternating
 * left and right directions so outgoing and incoming rows interleave across the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of horizontal slats across the viewport
const DURATION = 1.95; // seconds for each slat pair to travel across
const STAGGER = 0.045; // seconds between successive slats from top to bottom
const EASE = 'power2.inOut'; // slide easing curve
// ---------------------------------------------------------------------------------------------

const templates = [
  document.querySelector('#tpl-scene-0'),
  document.querySelector('#tpl-scene-1'),
];
const liveHost = document.querySelector('[data-live-host]');
const slatStage = document.querySelector('[data-slat-stage]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const counter = document.querySelector('[data-counter]');

let activeIndex = 0;
let timeline = null;

function mountLive(index) {
  liveHost.innerHTML = '';
  liveHost.appendChild(templates[index].content.cloneNode(true));
  document.body.classList.toggle('is-night', index === 1);
  label.textContent = index === 0 ? 'Switch to Winter Issue' : 'Back to Autumn Issue';
  counter.textContent = index === 0 ? '01 / 02' : '02 / 02';
}

function buildSlatStrip(sceneIndex, index, total) {
  const top = (index / total) * 100;
  const bottom = 100 - ((index + 1) / total) * 100;
  const strip = document.createElement('div');
  strip.className = 'slat-strip';
  strip.style.clipPath = `inset(${top.toFixed(4)}% 0 ${bottom.toFixed(4)}% 0)`;
  strip.appendChild(templates[sceneIndex].content.cloneNode(true));
  return strip;
}

function swapTo(nextIndex) {
  if (timeline) timeline.kill();

  slatStage.innerHTML = '';
  slatStage.classList.add('is-active');
  liveHost.style.visibility = 'hidden';

  const outgoingStrips = [];
  const incomingStrips = [];

  for (let i = 0; i < SLAT_COUNT; i++) {
    const outStrip = buildSlatStrip(activeIndex, i, SLAT_COUNT);
    const inStrip = buildSlatStrip(nextIndex, i, SLAT_COUNT);
    slatStage.appendChild(outStrip);
    slatStage.appendChild(inStrip);
    outgoingStrips.push(outStrip);
    incomingStrips.push(inStrip);

    // Alternate direction per slat: even rows slide left, odd rows slide right.
    const dir = i % 2 === 0 ? -1 : 1;
    gsap.set(outStrip, { xPercent: 0, opacity: 1 });
    gsap.set(inStrip, { xPercent: -dir * 100, opacity: 0.15 });
  }

  timeline = gsap.timeline({
    onUpdate() {
      if (timeline.progress() > 0.5) {
        document.body.classList.toggle('is-night', nextIndex === 1);
      }
    },
    onComplete() {
      activeIndex = nextIndex;
      mountLive(activeIndex);
      liveHost.style.visibility = 'visible';
      slatStage.classList.remove('is-active');
      slatStage.innerHTML = '';
      timeline = null;
    },
  });

  outgoingStrips.forEach((outStrip, i) => {
    const dir = i % 2 === 0 ? -1 : 1;
    const at = i * STAGGER;
    timeline.to(outStrip, {
      xPercent: dir * 100,
      opacity: 0.15,
      duration: DURATION,
      ease: EASE,
    }, at);
    timeline.to(incomingStrips[i], {
      xPercent: 0,
      opacity: 1,
      duration: DURATION,
      ease: EASE,
    }, at);
  });
}

mountLive(0);

trigger.addEventListener('click', () => {
  swapTo(1 - activeIndex);
});
