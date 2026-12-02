/**
 * Share nodes icon: detached endpoints pull into constellation alignment while connecting
 * edges draw outward from the source node, carrying light packets that trigger arrival ripples.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 0.9; // seconds for connecting edges to travel from source to satellites
const DRIFT_OFFSET = 8; // px outward separation of satellite nodes while disconnected
const RIPPLE_SCALE = 1.9; // expansion factor of arrival rings around each node
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-share-btn]');
const edgeTop = document.querySelector('[data-edge-top]');
const edgeBot = document.querySelector('[data-edge-bot]');
const nodeSrc = document.querySelector('[data-node-src]');
const nodeTop = document.querySelector('[data-node-top]');
const nodeBot = document.querySelector('[data-node-bot]');
const srcCircle = nodeSrc.querySelector('circle');
const topCircle = nodeTop.querySelector('circle');
const botCircle = nodeBot.querySelector('circle');
const pulseSrc = document.querySelector('[data-pulse-src]');
const pulseTop = document.querySelector('[data-pulse-top]');
const pulseBot = document.querySelector('[data-pulse-bot]');
const packetTop = document.querySelector('[data-packet-top]');
const packetBot = document.querySelector('[data-packet-bot]');
const avatars = [...document.querySelectorAll('[data-avatar]')];
const collabNote = document.querySelector('[data-collab-note]');
const linkBox = document.querySelector('[data-link-box]');
const linkPill = document.querySelector('[data-link-pill]');

gsap.set([edgeTop, edgeBot], { drawSVG: '0%' });
gsap.set(nodeTop, { x: DRIFT_OFFSET, y: -DRIFT_OFFSET * 0.65 });
gsap.set(nodeBot, { x: DRIFT_OFFSET, y: DRIFT_OFFSET * 0.65 });
gsap.set(pulseSrc, { svgOrigin: '28 58' });
gsap.set(pulseTop, { svgOrigin: '86 25' });
gsap.set(pulseBot, { svgOrigin: '86 91' });

let connected = false;
let activeTl = null;

function setConnected(next) {
  if (activeTl) activeTl.kill();
  const tl = gsap.timeline();
  activeTl = tl;

  if (next) {
    // Phase 1: source pulses, satellites pull into place, edges and packets travel across.
    tl.to(srcCircle, { fill: '#38bdf8', stroke: '#e0f2fe', duration: 0.35 }, 0)
      .fromTo(
        pulseSrc,
        { scale: 1, opacity: 0.9 },
        { scale: RIPPLE_SCALE, opacity: 0, duration: 0.75, ease: 'power2.out' },
        0.05
      )
      .to([nodeTop, nodeBot], { x: 0, y: 0, duration: 0.65, ease: 'back.out(1.6)' }, 0)
      .to(edgeTop, { drawSVG: '0% 100%', duration: DRAW_DURATION, ease: 'power2.inOut' }, 0.2)
      .to(edgeBot, { drawSVG: '0% 100%', duration: DRAW_DURATION, ease: 'power2.inOut' }, 0.32)
      .fromTo(
        packetTop,
        { cx: 28, cy: 58, opacity: 1 },
        { cx: 86, cy: 25, opacity: 0, duration: DRAW_DURATION, ease: 'power2.inOut' },
        0.2
      )
      .fromTo(
        packetBot,
        { cx: 28, cy: 58, opacity: 1 },
        { cx: 86, cy: 91, opacity: 0, duration: DRAW_DURATION, ease: 'power2.inOut' },
        0.32
      )
      // Phase 2: satellites bloom with cyan fill and concentric ripples as edges land.
      .to(topCircle, { fill: '#38bdf8', stroke: '#e0f2fe', duration: 0.38 }, 1.02)
      .to(botCircle, { fill: '#38bdf8', stroke: '#e0f2fe', duration: 0.38 }, 1.14)
      .fromTo(
        pulseTop,
        { scale: 1, opacity: 0.95 },
        { scale: RIPPLE_SCALE, opacity: 0, duration: 0.7, ease: 'power2.out' },
        1.04
      )
      .fromTo(
        pulseBot,
        { scale: 1, opacity: 0.95 },
        { scale: RIPPLE_SCALE, opacity: 0, duration: 0.7, ease: 'power2.out' },
        1.16
      )
      .call(
        () => {
          avatars.forEach((a) => a.classList.add('is-synced'));
          collabNote.textContent = '3 reviewers connected · live sync';
          linkBox.classList.add('is-live');
          linkPill.textContent = 'Shared';
        },
        null,
        1.15
      );
  } else {
    tl.to([topCircle, botCircle], { fill: '#172238', stroke: '#94a3b8', duration: 0.3 }, 0)
      .to(srcCircle, { fill: '#172238', stroke: '#e2e8f0', duration: 0.3 }, 0.1)
      .to([edgeTop, edgeBot], { drawSVG: '0%', duration: 0.65, ease: 'power2.inOut' }, 0.05)
      .to(nodeTop, { x: DRIFT_OFFSET, y: -DRIFT_OFFSET * 0.65, duration: 0.6, ease: 'power2.out' }, 0.25)
      .to(nodeBot, { x: DRIFT_OFFSET, y: DRIFT_OFFSET * 0.65, duration: 0.6, ease: 'power2.out' }, 0.25)
      .call(
        () => {
          avatars.forEach((a) => a.classList.remove('is-synced'));
          collabNote.textContent = '3 reviewers waiting for link';
          linkBox.classList.remove('is-live');
          linkPill.textContent = 'Private';
        },
        null,
        0.35
      );
  }
}

btn.addEventListener('click', () => {
  connected = !connected;
  setConnected(connected);
});
