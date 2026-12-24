import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const statusLed = document.getElementById('statusLed');
const statusText = document.getElementById('statusText');
const routeA = document.getElementById('routeA');
const routeB = document.getElementById('routeB');
const interlockBar = document.getElementById('interlockBar');
const transitPlacard = document.getElementById('transitPlacard');

const wires = [
  { node: document.getElementById('wire1'), baseY: 46, sag: 16 },
  { node: document.getElementById('wire2'), baseY: 68, sag: 18 },
  { node: document.getElementById('wire3'), baseY: 90, sag: 18 },
  { node: document.getElementById('wire4'), baseY: 112, sag: 14 }
];
const tensionTicks = document.getElementById('tensionTicks');
const trackMainGlow = document.getElementById('trackMainGlow');
const trackBranchGlow = document.getElementById('trackBranchGlow');
const pointBlade = document.getElementById('pointBlade');
const lockTie = document.getElementById('lockTie');
const clunkPulse = document.getElementById('clunkPulse');

const lampMain = document.getElementById('lampMain');
const lampLock = document.getElementById('lampLock');
const lampProve = document.getElementById('lampProve');
const leversLayer = document.getElementById('leversLayer');

// 6 heritage railway signal levers spaced across the frame
const LEVERS = [
  { x: 168, num: '1', name: 'MAIN', color: '#c43a2f', start: 0.02, end: 0.28 },
  { x: 356, num: '2', name: 'DIST', color: '#d89b32', start: 0.14, end: 0.40 },
  { x: 544, num: '3', name: 'PTS',  color: '#34383b', start: 0.26, end: 0.56 },
  { x: 732, num: '4', name: 'LOCK', color: '#2b6194', start: 0.40, end: 0.68 },
  { x: 920, num: '5', name: 'HOME', color: '#b83228', start: 0.54, end: 0.80 },
  { x: 1108, num: '6', name: 'CLR', color: '#2a8e62', start: 0.64, end: 0.90 }
];

const leverObjs = LEVERS.map((cfg) => {
  const g = el('g', { transform: `translate(${cfg.x}, 0)` }, leversLayer);

  // Curved cast-iron quadrant gate & notched slot
  el('path', {
    d: 'M -34 150 L -24 114 Q 0 98 24 114 L 34 150 Z',
    fill: '#1e1b18',
    stroke: '#705838',
    'stroke-width': 2
  }, g);
  el('rect', { x: -7, y: 114, width: 14, height: 34, rx: 4, fill: '#0b0908' }, g);

  // Shadow projected across deck as lever pulls over
  const shadow = el('ellipse', { cx: 0, cy: 146, rx: 14, ry: 5, fill: 'rgba(0,0,0,0.55)' }, g);

  // Articulated lever arm pivoting from deck slot (0, 146)
  const arm = el('g', { transform: 'translate(0, 146) rotate(-18)' }, g);
  // Great brass lower shaft
  el('rect', { x: -8, y: -124, width: 16, height: 128, rx: 4, fill: 'url(#brassShaft)', stroke: '#3a2912', 'stroke-width': 1.2 }, arm);
  // Enamelled color handle collar
  el('rect', { x: -12, y: -126, width: 24, height: 56, rx: 5, fill: cfg.color, stroke: '#151210', 'stroke-width': 1.5 }, arm);
  // Polished brass knob cap
  el('rect', { x: -11, y: -134, width: 22, height: 14, rx: 4, fill: 'url(#brassShaft)', stroke: '#4d3512', 'stroke-width': 1.1 }, arm);
  // Spring catch release lever alongside grip
  el('path', {
    d: 'M 14 -120 L 20 -120 L 20 -66 L 10 -66',
    fill: 'none',
    stroke: '#f0d48f',
    'stroke-width': 3.5,
    'stroke-linecap': 'round'
  }, arm);
  // Specular glint bar on handle
  el('line', { x1: -5, y1: -118, x2: -5, y2: -78, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, arm);

  // Riveted brass enamel plate bolted on the front face
  el('rect', { x: -46, y: 158, width: 92, height: 48, rx: 6, fill: '#f2e8d2', stroke: '#b88c42', 'stroke-width': 2 }, g);
  el('circle', { cx: -38, cy: 166, r: 2.2, fill: '#8b6629' }, g);
  el('circle', { cx: 38, cy: 166, r: 2.2, fill: '#8b6629' }, g);
  const numTxt = el('text', {
    x: -18, y: 190,
    fill: '#1b1815',
    'font-family': "'Mona Sans Var', sans-serif",
    'font-weight': '800',
    'font-size': '26',
    'text-anchor': 'middle'
  }, g);
  numTxt.textContent = cfg.num;

  const lblTxt = el('text', {
    x: 18, y: 186,
    fill: '#473d33',
    'font-family': "'Inter Var', sans-serif",
    'font-weight': '700',
    'font-size': '11',
    'letter-spacing': '0.1em',
    'text-anchor': 'middle'
  }, g);
  lblTxt.textContent = cfg.name;

  // Individual lock indicator pilot LED
  const led = el('circle', { cx: 34, cy: 196, r: 4, fill: '#3a342e', stroke: '#1c1814', 'stroke-width': 1 }, g);

  return { ...cfg, arm, shadow, led };
});

function apply(rawP) {
  const p = clamp(rawP);

  // --- 1. Pull levers one by one across the frame ---
  let pulledCount = 0;
  leverObjs.forEach((lv) => {
    const t = smooth(seg(p, lv.start, lv.end));
    if (t > 0.85) pulledCount++;
    // Upright back (-18 deg) -> pulled strongly forward (+34 deg)
    const deg = lerp(-18, 34, t);
    // Slight perspective drop as great brass handle swings forward toward the operator
    const scaleY = lerp(1.0, 0.82, t);
    lv.arm.setAttribute('transform', `translate(0, 146) rotate(${deg.toFixed(1)}) scale(1, ${scaleY.toFixed(3)})`);
    lv.shadow.setAttribute('cx', lerp(-14, 34, t).toFixed(1));
    lv.shadow.setAttribute('rx', lerp(12, 26, t).toFixed(1));

    if (t > 0.82) {
      lv.led.setAttribute('fill', '#45d694');
    } else if (t > 0.1) {
      lv.led.setAttribute('fill', '#f5c24e');
    } else {
      lv.led.setAttribute('fill', '#3a342e');
    }
  });

  // --- 2. Wire tensioning (slack catenary -> taut vibrating brass -> locked) ---
  const tension = smooth(seg(p, 0.14, 0.56));
  const vibAmp = Math.sin(clamp((p - 0.18) / 0.58) * Math.PI);
  wires.forEach((w, i) => {
    const sagNow = lerp(w.sag, 0, tension);
    // Subtle high-tension vertical hum right at the mid-still
    const midY = w.baseY + sagNow + (i % 2 === 0 ? -1 : 1) * vibAmp * 1.4;
    w.node.setAttribute('d', `M 44 ${w.baseY} Q 212 ${midY.toFixed(1)} 380 ${w.baseY}`);
    if (p < 0.2) {
      w.node.setAttribute('stroke', '#857863');
      w.node.setAttribute('stroke-width', '2.4');
    } else if (p < 0.78) {
      w.node.setAttribute('stroke', '#f7ca62');
      w.node.setAttribute('stroke-width', '3.0');
    } else {
      w.node.setAttribute('stroke', '#57d49c');
      w.node.setAttribute('stroke-width', '2.8');
    }
  });
  tensionTicks.setAttribute('opacity', clamp(vibAmp * 1.2).toFixed(3));

  // --- 3. Point blades clunk over & tracks illuminate ---
  const clunk = smooth(seg(p, 0.30, 0.68));
  const bladeX = lerp(626, 622, clunk);
  const bladeY = lerp(52, 76, clunk);
  pointBlade.setAttribute('x2', bladeX.toFixed(1));
  pointBlade.setAttribute('y2', bladeY.toFixed(1));
  pointBlade.setAttribute('stroke', p > 0.74 ? '#45d694' : '#ffe299');
  lockTie.setAttribute('y', lerp(42, 54, clunk).toFixed(1));
  lockTie.setAttribute('fill', p > 0.74 ? '#45d694' : '#f0b84b');

  // Clunk mechanical pulse right around mid-pull
  const pulseT = seg(p, 0.34, 0.70);
  clunkPulse.setAttribute('r', lerp(10, 42, pulseT).toFixed(1));
  clunkPulse.setAttribute('opacity', (Math.sin(pulseT * Math.PI) * 0.9).toFixed(3));

  trackMainGlow.setAttribute('opacity', (1 - smooth(seg(p, 0.30, 0.66))).toFixed(3));
  trackBranchGlow.setAttribute('opacity', smooth(seg(p, 0.56, 0.90)).toFixed(3));

  // --- 4. Proving lamps ---
  if (p < 0.28) {
    lampMain.setAttribute('fill', '#e04f3d');
    lampMain.setAttribute('filter', 'url(#lampGlowRed)');
    lampLock.setAttribute('fill', '#2b2e2e');
    lampLock.removeAttribute('filter');
    lampProve.setAttribute('fill', '#2b2e2e');
    lampProve.removeAttribute('filter');
    statusLed.style.background = '#e04f3d';
    statusLed.style.boxShadow = '0 0 9px rgba(224,79,61,0.9)';
    statusText.textContent = 'Main Line · Normal';
  } else if (p < 0.74) {
    lampMain.setAttribute('fill', '#3a2c29');
    lampMain.removeAttribute('filter');
    lampLock.setAttribute('fill', '#f5bf47');
    lampLock.setAttribute('filter', 'url(#lampGlowAmber)');
    lampProve.setAttribute('fill', '#524424');
    lampProve.removeAttribute('filter');
    statusLed.style.background = '#f5bf47';
    statusLed.style.boxShadow = '0 0 11px rgba(245,191,71,0.95)';
    statusText.textContent = `Setting Route · ${pulledCount} / 6 Pulled`;
  } else {
    lampMain.setAttribute('fill', '#2a2e2e');
    lampMain.removeAttribute('filter');
    lampLock.setAttribute('fill', '#45d694');
    lampLock.setAttribute('filter', 'url(#lampGlowGreen)');
    lampProve.setAttribute('fill', '#45d694');
    lampProve.setAttribute('filter', 'url(#lampGlowGreen)');
    statusLed.style.background = '#45d694';
    statusLed.style.boxShadow = '0 0 12px rgba(69,214,148,0.95)';
    statusText.textContent = 'Harbour Branch · Locked & Proved';
  }

  // --- 5. Observation window route wipe (right to left behind interlocking brass bar) ---
  const wipe = smooth(seg(p, 0.14, 0.86));
  const leftClip = ((1 - wipe) * 100).toFixed(2);
  routeB.style.clipPath = `inset(0 0 0 ${leftClip}%)`;

  const barX = (1 - wipe) * window.innerWidth;
  const barVis = Math.sin(clamp((p - 0.10) / 0.80) * Math.PI);
  interlockBar.style.transform = `translateX(${barX.toFixed(1)}px)`;
  interlockBar.style.opacity = clamp(barVis * 1.15).toFixed(3);

  // Clean subtle dim on Route A as shutter passes across
  routeA.style.opacity = (1 - smooth(seg(p, 0.62, 0.90)) * 0.4).toFixed(3);

  // Crisp enamel transit placard centered right during mid-clunk
  const placardVis = Math.sin(clamp((p - 0.28) / 0.44) * Math.PI);
  transitPlacard.style.opacity = clamp(placardVis * 1.1).toFixed(3);
}

apply(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.6
  },
  onUpdate: () => apply(proxy.p)
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
  apply(proxy.p);
});
