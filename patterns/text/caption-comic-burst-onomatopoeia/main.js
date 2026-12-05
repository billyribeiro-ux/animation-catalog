/**
 * Comic-book onomatopoeia bursts.
 *
 * Every pointer press spawns a jagged two-layer starburst SVG at the impact
 * point with a shouted word from the sound-effects lexicon. The burst pops in
 * with an overshoot, shakes on impact the way print comics draw impact frames,
 * then dissolves while scaling away. Bursts are independent and are removed
 * when they finish, so rapid clicks stack without leaking.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BURST_SIZE = 340; // pixel size of one starburst
const MAX_BURSTS = 5;   // simultaneous bursts kept on stage
const POP_TIME = 0.34;  // seconds to scale in
const SHAKE_TIME = 0.7; // seconds of impact shake after the pop
const FADE_AT = 1.12;   // seconds into the burst's life when the dissolve starts
const WORDS = ['POW!', 'BAM!', 'ZOK!', 'WHAM!', 'KRAK!', 'SPLAT!', 'BLAM!', 'ZAP!'];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const stage = document.querySelector('.stage');
const bursts = document.querySelector('[data-bursts]');

function starPoints(spikes, outer, inner, wobble) {
  const points = [];
  const total = spikes * 2;
  const start = Math.random() * Math.PI * 2;
  for (let i = 0; i < total; i++) {
    const angle = start + (i / total) * Math.PI * 2;
    const radius = (i % 2 === 0 ? outer : inner) + (Math.random() - 0.5) * wobble;
    points.push(`${(100 + Math.cos(angle) * radius).toFixed(1)},${(100 + Math.sin(angle) * radius).toFixed(1)}`);
  }
  return points.join(' ');
}

function buildBurst() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'burst');

  const back = document.createElementNS(NS, 'polygon');
  back.setAttribute('points', starPoints(12, 92, 46, 14));
  back.setAttribute('fill', '#d43e2a');
  back.setAttribute('stroke', '#17130e');
  back.setAttribute('stroke-width', '5');
  svg.appendChild(back);

  const front = document.createElementNS(NS, 'polygon');
  front.setAttribute('points', starPoints(11, 76, 40, 12));
  front.setAttribute('fill', '#ffd24a');
  front.setAttribute('stroke', '#17130e');
  front.setAttribute('stroke-width', '4');
  svg.appendChild(front);

  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  const text = document.createElementNS(NS, 'text');
  text.setAttribute('x', '100');
  text.setAttribute('y', '100');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('dominant-baseline', 'central');
  text.setAttribute('class', 'burst-word');
  text.setAttribute('style', `font-size: ${word.length > 4 ? 30 : 38}px;`);
  text.textContent = word;
  svg.appendChild(text);
  return svg;
}

function spawn(x, y) {
  const svg = buildBurst();
  svg.style.left = `${x - BURST_SIZE / 2}px`;
  svg.style.top = `${y - BURST_SIZE / 2}px`;
  bursts.appendChild(svg);
  while (bursts.children.length > MAX_BURSTS) bursts.firstElementChild.remove();

  const tilt = gsap.utils.random(-14, 14);
  gsap.timeline({ onComplete: () => svg.remove() })
    .fromTo(
      svg,
      { scale: 0.12, autoAlpha: 0, rotation: tilt - 26, transformOrigin: '50% 50%' },
      { scale: 1, autoAlpha: 1, rotation: tilt, duration: POP_TIME, ease: 'back.out(2.1)' }
    )
    .to(svg, {
      keyframes: { x: [8, -7, 5, -3, 1, 0], y: [-6, 5, -4, 2, -1, 0] },
      duration: SHAKE_TIME,
      ease: 'none',
    })
    .to(svg, { scale: 1.24, autoAlpha: 0, rotation: tilt + 9, duration: 0.58, ease: 'power2.in' }, FADE_AT);
}

stage.addEventListener('pointerdown', (event) => spawn(event.clientX, event.clientY));
