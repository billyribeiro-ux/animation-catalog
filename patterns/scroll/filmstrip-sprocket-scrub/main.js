/**
 * 35mm filmstrip sprocket scrub driven by vertical scroll.
 *
 * Twelve sequential frames from the studio chrome turntable sequence sit inside a perforated
 * 35mm celluloid strip that scrubs horizontally across a fixed illuminated projector gate.
 * Scroll drives translation, deterministic optical gate weave jitter, and a synchronized
 * SMPTE timecode tick ruler.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the film transport lags behind scroll
const FRAME_COUNT = 12; // sequential frames cut from the 48-frame reel
const CELL_WIDTH = 384; // width in px of each 35mm frame cell along the strip
const JITTER_Y = 2.4; // vertical px amplitude of deterministic projector gate weave
const JITTER_ROT = 0.28; // degrees of subtle registration wobble across frames
const FPS = 24; // nominal cinema frame rate for SMPTE timecode display
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const gateStage = document.querySelector('[data-gate-stage]');
const strip = document.querySelector('[data-strip]');
const framesRow = document.querySelector('[data-frames]');
const perfsTop = document.querySelector('[data-perfs-top]');
const perfsBot = document.querySelector('[data-perfs-bot]');
const rulerTrack = document.querySelector('[data-ruler-track]');
const rulerSvg = document.querySelector('[data-ruler-svg]');
const tcEl = document.querySelector('[data-tc]');
const frameNumEl = document.querySelector('[data-frame-num]');
const feetEl = document.querySelector('[data-feet]');
const slateEl = document.querySelector('[data-slate]');
const jitterEl = document.querySelector('[data-jitter]');
const pctEl = document.querySelector('[data-pct]');

const SLATES = [
  'Take 01 · Entry Azimuth',
  'Take 01 · Specular Turn',
  'Take 01 · Apex Profile',
  'Take 01 · Reverse Arc',
  'Take 01 · Terminal Lock',
];

const cells = [];
const stripWidth = FRAME_COUNT * CELL_WIDTH;

for (let i = 0; i < FRAME_COUNT; i++) {
  const seqIdx = String(i * 4).padStart(3, '0');
  const edgeCode = `${14 + Math.floor(i / 2)}${i % 2 === 1 ? 'A' : ''}`;
  const cell = document.createElement('article');
  cell.className = 'cell';
  cell.innerHTML = `
    <div class="cell-edge-top"><span>KODAK 5219 · 500T</span><span>▸ ${edgeCode}</span></div>
    <div class="cell-frame"><img src="/assets/sequence/frame-${seqIdx}.jpg" alt="35mm frame ${i + 1}" /></div>
    <div class="cell-edge-bot"><span>KEYKODE ${String(410 + i * 4)}</span><span>35MM · #${String(i + 1).padStart(2, '0')}</span></div>
  `;
  framesRow.appendChild(cell);
  cells.push(cell);
}

// Build repeating 35mm sprocket perforations across the full strip width.
const perfCount = Math.ceil(stripWidth / 46);
for (let i = 0; i < perfCount; i++) {
  const topPerf = document.createElement('span');
  topPerf.className = 'perf';
  perfsTop.appendChild(topPerf);
  const botPerf = document.createElement('span');
  botPerf.className = 'perf';
  perfsBot.appendChild(botPerf);
}

// Build synchronized timecode tick ruler SVG.
const rulerTickStep = 16;
const rulerSeconds = FRAME_COUNT;
const rulerWidth = rulerSeconds * 8 * rulerTickStep + 200;
rulerSvg.setAttribute('width', String(rulerWidth));
rulerSvg.setAttribute('viewBox', `0 0 ${rulerWidth} 46`);

for (let i = 0; i <= rulerSeconds * 8; i++) {
  const x = 100 + i * rulerTickStep;
  const isSec = i % 8 === 0;
  const isHalf = i % 4 === 0;
  const y1 = isSec ? 8 : isHalf ? 18 : 26;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', String(x));
  line.setAttribute('x2', String(x));
  line.setAttribute('y1', String(y1));
  line.setAttribute('y2', '42');
  line.setAttribute('stroke', isSec ? '#ffad56' : isHalf ? 'rgba(243,236,224,0.45)' : 'rgba(243,236,224,0.2)');
  line.setAttribute('stroke-width', isSec ? '1.5' : '1');
  rulerSvg.appendChild(line);

  if (isSec) {
    const sec = i / 8;
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', String(x + 5));
    label.setAttribute('y', '16');
    label.setAttribute('fill', 'rgba(243,236,224,0.75)');
    label.setAttribute('font-size', '9');
    label.setAttribute('font-family', 'ui-monospace, Menlo, monospace');
    label.textContent = `00:${String(sec).padStart(2, '0')}:00`;
    rulerSvg.appendChild(label);
  }
}

const state = { progress: 0 };

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const stageW = gateStage.clientWidth || window.innerWidth;
  const centerX = stageW * 0.5;

  // Center frame 0 at progress 0, and frame (FRAME_COUNT - 1) at progress 1.
  const startX = centerX - CELL_WIDTH * 0.5;
  const travel = (FRAME_COUNT - 1) * CELL_WIDTH;
  const x = startX - p * travel;

  // Subtle deterministic optical gate jitter that settles cleanly at every scroll stop.
  const jitterY = Math.sin(p * (FRAME_COUNT - 1) * Math.PI * 2.15 + 0.6) * JITTER_Y;
  const jitterRot = Math.cos(p * (FRAME_COUNT - 1) * Math.PI * 1.65) * JITTER_ROT;

  strip.style.transform = `translate3d(${x.toFixed(1)}px, ${jitterY.toFixed(2)}px, 0) rotate(${jitterRot.toFixed(3)}deg)`;

  const activeFrame = Math.round(p * (FRAME_COUNT - 1));
  cells.forEach((cell, idx) => {
    cell.classList.toggle('is-gate', idx === activeFrame);
  });

  // Sync horizontal timecode tick ruler under the center playhead.
  const rulerW = rulerTrack.clientWidth || stageW;
  const rulerTravel = (FRAME_COUNT - 1) * 8 * rulerTickStep;
  const rulerX = rulerW * 0.5 - 100 - p * rulerTravel;
  rulerSvg.style.transform = `translate3d(${rulerX.toFixed(1)}px, 0, 0)`;

  const totalFrames = Math.round(p * (FRAME_COUNT - 1) * FPS);
  const secs = Math.floor(totalFrames / FPS);
  const remFrames = totalFrames % FPS;
  tcEl.textContent = `01:00:${String(secs).padStart(2, '0')}:${String(remFrames).padStart(2, '0')}`;
  frameNumEl.textContent = `${String(activeFrame + 1).padStart(2, '0')} / ${FRAME_COUNT}`;
  feetEl.textContent = `${((activeFrame * 0.625)).toFixed(1).padStart(4, '0')} FT`;

  const slateIdx = Math.min(SLATES.length - 1, Math.floor(p * SLATES.length));
  slateEl.textContent = SLATES[slateIdx];
  const jSign = jitterY >= 0 ? '+' : '';
  jitterEl.textContent = `${jSign}${jitterY.toFixed(1)}px`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

window.addEventListener('resize', render);
