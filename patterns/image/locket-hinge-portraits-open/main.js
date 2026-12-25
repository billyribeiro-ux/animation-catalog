import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.65;

const chainSvg = document.getElementById('chainSvg');
const velvetShadow = document.getElementById('velvetShadow');
const locketBack = document.getElementById('locketBack');
const lidLeft = document.getElementById('lidLeft');
const lidRight = document.getElementById('lidRight');
const lidLeftFront = document.getElementById('lidLeftFront');
const lidRightFront = document.getElementById('lidRightFront');
const lidLeftInside = document.getElementById('lidLeftInside');
const lidRightInside = document.getElementById('lidRightInside');

const portraitLeft = document.getElementById('portraitLeft');
const portraitRight = document.getElementById('portraitRight');
const capLeft = document.getElementById('capLeft');
const capRight = document.getElementById('capRight');
const glassLeft = document.getElementById('glassLeft');
const glassRight = document.getElementById('glassRight');
const hingeBridge = document.getElementById('hingeBridge');

const phaseLabel = document.getElementById('phaseLabel');
const phaseFill = document.getElementById('phaseFill');

const specStops = [];

function createNode(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

// Build ornate guilloché enamel front lid SVG (used identically for left & right halves, clipped by CSS overflow)
function buildFrontLidSvg(uid) {
  const svg = createNode('svg', {
    class: 'lid-svg',
    viewBox: '0 0 310 396',
    'aria-hidden': 'true',
  });
  const defs = createNode('defs', {}, svg);

  // Outer gilt metallic bezel gradient
  const giltGrad = createNode('linearGradient', { id: `gilt-${uid}`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  [
    ['0%', '#4a320b'],
    ['20%', '#c99b42'],
    ['38%', '#fff2c2'],
    ['54%', '#9e7226'],
    ['74%', '#f5dd95'],
    ['100%', '#3d2809'],
  ].forEach(([offset, color]) => createNode('stop', { offset, 'stop-color': color }, giltGrad));

  // Deep teal-cobalt enamel inlay gradient
  const enamelGrad = createNode('radialGradient', { id: `enamel-${uid}`, cx: '42%', cy: '34%', r: '68%' }, defs);
  createNode('stop', { offset: '0%', 'stop-color': '#2b7c8f' }, enamelGrad);
  createNode('stop', { offset: '46%', 'stop-color': '#13414e' }, enamelGrad);
  createNode('stop', { offset: '84%', 'stop-color': '#0b262f' }, enamelGrad);
  createNode('stop', { offset: '100%', 'stop-color': '#06151b' }, enamelGrad);

  // Moving specular gold glint gradient linked to scroll progress
  const specGrad = createNode('linearGradient', { id: `spec-${uid}`, x1: '0%', y1: '0%', x2: '100%', y2: '35%' }, defs);
  const s0 = createNode('stop', { offset: '0.1', 'stop-color': '#fff6d6', 'stop-opacity': '0' }, specGrad);
  const s1 = createNode('stop', { offset: '0.3', 'stop-color': '#fff6d6', 'stop-opacity': '0.52' }, specGrad);
  const s2 = createNode('stop', { offset: '0.5', 'stop-color': '#fff6d6', 'stop-opacity': '0' }, specGrad);
  specStops.push({ s0, s1, s2 });

  // Outer oval gilt rim
  createNode('ellipse', { cx: 155, cy: 198, rx: 151, ry: 194, fill: `url(#gilt-${uid})`, stroke: '#3d2809', 'stroke-width': 1.2 }, svg);
  // Milgrain pearl dots along bezel
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const cx = 155 + Math.cos(a) * 141.5;
    const cy = 198 + Math.sin(a) * 184.5;
    createNode('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 1.7, fill: '#fff1bc', opacity: 0.78 }, svg);
  }
  // Enamel oval plate
  createNode('ellipse', { cx: 155, cy: 198, rx: 132, ry: 174, fill: `url(#enamel-${uid})`, stroke: '#d7ad53', 'stroke-width': 2.4 }, svg);

  // Hairline engine-turned sunburst guilloché rays
  const rays = createNode('g', { stroke: '#e8c979', 'stroke-width': 0.55, opacity: 0.32 }, svg);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const x1 = 155 + Math.cos(a) * 38;
    const y1 = 198 + Math.sin(a) * 48;
    const x2 = 155 + Math.cos(a) * 126;
    const y2 = 198 + Math.sin(a) * 168;
    createNode('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) }, rays);
  }

  // Concentric hairline guilloché ovals
  [
    [118, 158, 0.55],
    [102, 138, 0.32],
    [82, 112, 0.38],
  ].forEach(([rx, ry, op]) => {
    createNode('ellipse', { cx: 155, cy: 198, rx, ry, fill: 'none', stroke: '#f0d488', 'stroke-width': 0.85, opacity: op }, svg);
  });

  // Central gilt compass star medallion
  const star = createNode('g', { transform: 'translate(155, 198)' }, svg);
  createNode('ellipse', { cx: 0, cy: 0, rx: 40, ry: 50, fill: `url(#gilt-${uid})`, stroke: '#3d2809', 'stroke-width': 1 }, star);
  createNode('ellipse', { cx: 0, cy: 0, rx: 32, ry: 41, fill: '#10343f', stroke: '#fff0b8', 'stroke-width': 0.9 }, star);
  createNode(
    'path',
    {
      d: 'M 0 -33 L 7 -9 L 25 0 L 7 9 L 0 33 L -7 9 L -25 0 L -7 -9 Z',
      fill: `url(#gilt-${uid})`,
      stroke: '#3d2809',
      'stroke-width': 0.6,
    },
    star
  );
  createNode('circle', { cx: 0, cy: 0, r: 4.8, fill: '#fff5cf', stroke: '#8c6320', 'stroke-width': 1 }, star);

  // Subtle center parting seam line
  createNode('line', { x1: 155, y1: 6, x2: 155, y2: 390, stroke: '#2c1c06', 'stroke-width': 1.8, opacity: 0.72 }, svg);
  // Sweeping gold specular sheen overlay (alpha blend without screen-mode flattening artifact)
  createNode('ellipse', { cx: 155, cy: 198, rx: 148, ry: 191, fill: `url(#spec-${uid})`, opacity: 0.78 }, svg);

  return svg;
}

// Build brushed champagne-gold engraved interior face of each outer lid
function buildInsideLidSvg(uid) {
  const svg = createNode('svg', {
    class: 'lid-svg',
    viewBox: '0 0 310 396',
    'aria-hidden': 'true',
  });
  const defs = createNode('defs', {}, svg);
  const innerGrad = createNode('linearGradient', { id: `inner-${uid}`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
  createNode('stop', { offset: '0%', 'stop-color': '#5d4012' }, innerGrad);
  createNode('stop', { offset: '36%', 'stop-color': '#c79b44' }, innerGrad);
  createNode('stop', { offset: '55%', 'stop-color': '#f3db94' }, innerGrad);
  createNode('stop', { offset: '100%', 'stop-color': '#6d4c17' }, innerGrad);

  createNode('ellipse', { cx: 155, cy: 198, rx: 151, ry: 194, fill: `url(#inner-${uid})`, stroke: '#3d2809', 'stroke-width': 1.4 }, svg);
  createNode('ellipse', { cx: 155, cy: 198, rx: 132, ry: 174, fill: 'none', stroke: '#4a310a', 'stroke-width': 1.2, opacity: 0.55 }, svg);
  createNode('ellipse', { cx: 155, cy: 198, rx: 118, ry: 158, fill: 'none', stroke: '#fff3c8', 'stroke-width': 0.8, 'stroke-dasharray': '3 5', opacity: 0.6 }, svg);

  // Subtle hairline engraving rings
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x1 = 155 + Math.cos(a) * 66;
    const y1 = 198 + Math.sin(a) * 86;
    const x2 = 155 + Math.cos(a) * 116;
    const y2 = 198 + Math.sin(a) * 154;
    createNode('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: '#5d3e0f', 'stroke-width': 0.6, opacity: 0.4 }, svg);
  }
  return svg;
}

lidLeftFront.appendChild(buildFrontLidSvg('lf'));
lidRightFront.appendChild(buildFrontLidSvg('rf'));
lidLeftInside.appendChild(buildInsideLidSvg('li'));
lidRightInside.appendChild(buildInsideLidSvg('ri'));

let currentProgress = 0;

function render(p) {
  currentProgress = clamp01(p);
  phaseFill.style.width = `${currentProgress * 100}%`;

  // Act timings:
  // 0.00 - 0.56: Outer enamel & gilt lids swing outward on their pin hinges (0° -> ±168°)
  // 0.28 - 0.94: Twin oval portrait frames pivot and slide cleanly outward side-by-side on the velvet field
  // Specular highlights sweep smoothly across enamel, gold, and domed glass across the entire motion
  const lidT = smooth(currentProgress / 0.56);
  const spreadT = smooth((currentProgress - 0.28) / 0.64);
  const settleT = smooth((currentProgress - 0.70) / 0.30);

  const lidAngle = lerp(0, 168, lidT);
  // Move lids cleanly behind the twin portraits once past 85° so there is zero Z intersection
  const lidZ = lerp(42, -26, smooth((lidAngle - 62) / 48));
  lidLeft.style.transform = `translateZ(${lidZ.toFixed(1)}px) rotateY(${(-lidAngle).toFixed(2)}deg)`;
  lidRight.style.transform = `translateZ(${lidZ.toFixed(1)}px) rotateY(${lidAngle.toFixed(2)}deg)`;

  // Fade outer lids gracefully offstage once the twin portraits claim the velvet field
  const lidFade = 1 - smooth((currentProgress - 0.56) / 0.32);
  lidLeft.style.opacity = lidFade.toFixed(3);
  lidRight.style.opacity = lidFade.toFixed(3);

  // Move chain upward gracefully as the locket opens into a flat tabletop display
  chainSvg.style.opacity = (1 - smooth((currentProgress - 0.30) / 0.36)).toFixed(3);
  chainSvg.style.transform = `translateX(-50%) translateY(${(-spreadT * 62).toFixed(1)}px)`;

  // Central cradle sits cleanly behind portraits & fades softly into velvet once open
  locketBack.style.opacity = (1 - smooth((currentProgress - 0.52) / 0.36) * 0.92).toFixed(3);
  locketBack.style.transform = `translateZ(-40px) scale(${lerp(1, 0.88, spreadT).toFixed(3)})`;

  // Twin oval portrait frames hinge outward symmetrically onto the dark velvet field
  // At mid-swing both ovals fit cleanly side-by-side inside the open case (scale 0.56, sep 74px) with zero overlap
  const sep = lerp(74, 166, spreadT);
  const pScale = lerp(0.54, 1.0, spreadT);
  const pOpacity = smooth((currentProgress - 0.14) / 0.22);
  const capOpacity = smooth((currentProgress - 0.72) / 0.26);

  // Left & right sit cleanly on Z=28 (in front of lids and cradle)
  portraitLeft.style.opacity = pOpacity.toFixed(3);
  portraitLeft.style.transform = `translateX(${(-sep).toFixed(1)}px) translateZ(28px) scale(${pScale.toFixed(3)})`;

  portraitRight.style.opacity = pOpacity.toFixed(3);
  portraitRight.style.transform = `translateX(${sep.toFixed(1)}px) translateZ(30px) scale(${pScale.toFixed(3)})`;

  capLeft.style.opacity = capOpacity.toFixed(3);
  capRight.style.opacity = capOpacity.toFixed(3);

  // Double-knuckle pin-hinge bridge materializes between the two open ovals
  hingeBridge.style.opacity = smooth((currentProgress - 0.56) / 0.30).toFixed(3);
  hingeBridge.style.transform = `translateZ(20px) scaleX(${lerp(0.25, 1, spreadT).toFixed(3)})`;

  // Velvet cast shadow widens to embrace the twin portraits
  velvetShadow.style.width = `${lerp(330, 690, spreadT).toFixed(1)}px`;
  velvetShadow.style.height = `${lerp(410, 390, spreadT).toFixed(1)}px`;

  // Dynamic gold specular light sweep across enamel lids & portrait domes
  const specCenter = lerp(0.22, 0.78, currentProgress);
  specStops.forEach(({ s0, s1, s2 }) => {
    s0.setAttribute('offset', Math.max(0, specCenter - 0.22).toFixed(3));
    s1.setAttribute('offset', specCenter.toFixed(3));
    s2.setAttribute('offset', Math.min(1, specCenter + 0.22).toFixed(3));
  });

  const domeAngle = lerp(110, 146, currentProgress);
  const gBg = `linear-gradient(${domeAngle.toFixed(1)}deg, rgba(255, 250, 232, ${lerp(0.28, 0.38, settleT).toFixed(2)}) 0%, rgba(255, 246, 212, 0.08) 30%, transparent 52%, rgba(0, 0, 0, 0.22) 86%)`;
  glassLeft.style.background = gBg;
  glassRight.style.background = gBg;

  if (currentProgress < 0.22) {
    phaseLabel.textContent = 'I · CLOSED CASE';
  } else if (currentProgress < 0.76) {
    phaseLabel.textContent = 'II · LIDS SWINGING';
  } else {
    phaseLabel.textContent = 'III · TWIN PORTRAITS';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => render(currentProgress));
