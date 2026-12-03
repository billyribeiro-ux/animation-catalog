/**
 * Vinyl turntable scrub: a pinned LP platter spins while a pivoting S-shaped tonearm tracks
 * inward across concentric groove bands, advancing through four audio liner-note chapters.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the platter and tonearm lag behind scroll
const PLATTER_TURNS = 3.25; // full vinyl rotations across the track
const ARM_START_DEG = 14; // tonearm angle at outer lead-in groove
const ARM_END_DEG = 41; // tonearm angle at inner run-out groove
const TOTAL_SECONDS = 1122; // 18:42 total side A duration
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const groovesGroup = document.querySelector('[data-grooves]');
const platter = document.querySelector('[data-platter]');
const tonearm = document.querySelector('[data-tonearm]');
const activeGroove = document.querySelector('[data-active-groove]');
const timeEl = document.querySelector('[data-time]');
const armDegEl = document.querySelector('[data-arm-deg]');
const radiusEl = document.querySelector('[data-radius]');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const chapterFills = [...document.querySelectorAll('[data-ch-fill]')];

// Generate concentric vinyl grooves with subtle track-gap bands between the 4 chapters.
const trackGaps = new Set([172, 144, 116]);
for (let r = 84; r <= 204; r += 4) {
  const isGap = trackGaps.has(r);
  const circle = document.createElementNS(NS, 'circle');
  circle.setAttribute('cx', '282');
  circle.setAttribute('cy', '280');
  circle.setAttribute('r', String(r));
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', isGap ? 'rgba(255,244,230,0.16)' : 'rgba(255,244,230,0.06)');
  circle.setAttribute('stroke-width', isGap ? '1.6' : '0.8');
  groovesGroup.appendChild(circle);
}

const formatTime = (secs) => {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

function render(progress) {
  const spinDeg = progress * PLATTER_TURNS * 360;
  const armDeg = ARM_START_DEG + (ARM_END_DEG - ARM_START_DEG) * progress;
  const grooveR = 200 - (200 - 88) * progress;
  const radiusMm = Math.round(146 - (146 - 60) * progress);

  platter.setAttribute('transform', `rotate(${spinDeg.toFixed(2)} 282 280)`);
  tonearm.setAttribute('transform', `rotate(${armDeg.toFixed(2)} 566 126)`);
  activeGroove.setAttribute('r', grooveR.toFixed(1));

  timeEl.textContent = formatTime(progress * TOTAL_SECONDS);
  armDegEl.textContent = `${armDeg.toFixed(1)}°`;
  radiusEl.textContent = `${radiusMm} mm`;

  const count = chapters.length;
  const activeIdx = Math.min(count - 1, Math.floor(progress * count));
  chapters.forEach((node, idx) => {
    const start = idx / count;
    const end = (idx + 1) / count;
    const local = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    node.classList.toggle('active', idx === activeIdx);
    gsap.set(chapterFills[idx], { scaleX: local });
  });
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
