import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVG_NS = 'http://www.w3.org/2000/svg';

const beltSlats = document.getElementById('beltSlats');
const envelopeGroup = document.getElementById('envelopeGroup');
const rollerHead = document.getElementById('rollerHead');
const springL = document.getElementById('springL');
const springR = document.getElementById('springR');
const drumGrooves = document.getElementById('drumGrooves');
const inkMistLayer = document.getElementById('inkMistLayer');

const mark3 = document.getElementById('mark3');
const mark2 = document.getElementById('mark2');
const mark1 = document.getElementById('mark1');

const statusText = document.getElementById('statusText');
const lamp = document.getElementById('lamp');
const stampCounter = document.getElementById('stampCounter');

// Build conveyor belt slats once
const SLAT_SPACING = 60;
const SLAT_COUNT = 24;
for (let i = -2; i < SLAT_COUNT; i++) {
  const x = i * SLAT_SPACING;
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', `translate(${x}, 214)`);
  const bar = document.createElementNS(SVG_NS, 'rect');
  bar.setAttribute('x', '0');
  bar.setAttribute('y', '0');
  bar.setAttribute('width', '4');
  bar.setAttribute('height', '248');
  bar.setAttribute('fill', 'rgba(255,255,255,0.06)');
  g.appendChild(bar);
  const chev = document.createElementNS(SVG_NS, 'path');
  chev.setAttribute('d', 'M 22,110 L 34,124 L 22,138');
  chev.setAttribute('fill', 'none');
  chev.setAttribute('stroke', 'rgba(212,166,83,0.14)');
  chev.setAttribute('stroke-width', '2');
  chev.setAttribute('stroke-linecap', 'round');
  g.appendChild(chev);
  beltSlats.appendChild(g);
}

// Build deterministic ink mist spray droplets + concentric chop ring + soft halo once
const mistHalo = document.createElementNS(SVG_NS, 'circle');
mistHalo.setAttribute('cx', '0');
mistHalo.setAttribute('cy', '-12');
mistHalo.setAttribute('r', '96');
mistHalo.setAttribute('fill', 'rgba(212, 166, 83, 0.22)');
mistHalo.setAttribute('opacity', '0');
inkMistLayer.appendChild(mistHalo);

const shockCircle = document.createElementNS(SVG_NS, 'circle');
shockCircle.setAttribute('cx', '0');
shockCircle.setAttribute('cy', '0');
shockCircle.setAttribute('r', '26');
shockCircle.setAttribute('fill', 'none');
shockCircle.setAttribute('stroke', '#f2e8d6');
shockCircle.setAttribute('stroke-width', '2.8');
shockCircle.setAttribute('stroke-dasharray', '10 6');
shockCircle.setAttribute('opacity', '0');
inkMistLayer.appendChild(shockCircle);

const mistDrops = [
  { dx: -102, dy: -46, r: 5.5 },
  { dx: -84, dy: -72, r: 4.0 },
  { dx: -68, dy: 42, r: 6.2 },
  { dx: -118, dy: 12, r: 4.5 },
  { dx: -52, dy: -88, r: 3.6 },
  { dx: 76, dy: -66, r: 5.2 },
  { dx: 108, dy: -28, r: 4.8 },
  { dx: 96, dy: 34, r: 5.8 },
  { dx: 64, dy: 62, r: 3.8 },
  { dx: 126, dy: 14, r: 3.4 },
  { dx: -44, dy: 72, r: 4.2 },
  { dx: 32, dy: -78, r: 3.5 },
  { dx: -92, dy: -16, r: 3.0 },
  { dx: 82, dy: 8, r: 3.2 },
  { dx: -26, dy: -56, r: 4.6 },
  { dx: 46, dy: 48, r: 4.4 },
  { dx: -132, dy: -24, r: 2.8 },
  { dx: 138, dy: -40, r: 2.9 },
];

const mistEls = mistDrops.map((d) => {
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('r', (d.r * 1.15).toFixed(1));
  c.setAttribute('fill', '#111418');
  c.setAttribute('stroke', 'rgba(241,236,226,0.45)');
  c.setAttribute('stroke-width', '1');
  c.setAttribute('opacity', '0');
  inkMistLayer.appendChild(c);
  return c;
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function buildSpringPath(cx, bottomY) {
  const topY = 38;
  const h = bottomY - topY;
  const segs = 6;
  const parts = [`M ${cx},${topY}`];
  for (let i = 1; i <= segs; i++) {
    const y = topY + (h * i) / segs;
    const x = i === segs ? cx : cx + (i % 2 === 0 ? -12 : 12);
    parts.push(`L ${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return parts.join(' ');
}

function render(rawP) {
  const p = clamp01(rawP);

  // Envelope travels cleanly left -> right across belt:
  // p=0.0 -> x=46   (completely left of roller, all 3 stamps clean)
  // p=0.5 -> x=283  (middle stamp center 283+317=600 dead under roller!)
  // p=1.0 -> x=684  (completely right of roller, all 3 cancelled stamps unobstructed)
  let envX;
  if (p <= 0.5) {
    envX = lerp(46, 283, p * 2);
  } else {
    envX = lerp(283, 684, (p - 0.5) * 2);
  }
  envelopeGroup.setAttribute('transform', `translate(${envX.toFixed(1)}, 226)`);

  // Belt slats scroll at matching conveyor pace
  const beltShift = (p * 420) % SLAT_SPACING;
  beltSlats.setAttribute('transform', `translate(${beltShift.toFixed(1)}, 0)`);

  // Stamp strike thresholds based on when each stamp center passes x=600:
  // stamp3 (local 403): passes x=600 around envX=197 -> p≈0.32
  // stamp2 (local 317): passes x=600 around envX=283 -> p=0.50
  // stamp1 (local 231): passes x=600 around envX=369 -> p≈0.61
  const m3 = smooth(0.28, 0.36, p);
  const m2 = smooth(0.46, 0.52, p);
  const m1 = smooth(0.60, 0.68, p);

  mark3.setAttribute('opacity', (m3 * 0.94).toFixed(3));
  mark2.setAttribute('opacity', (m2 * 0.94).toFixed(3));
  mark1.setAttribute('opacity', (m1 * 0.94).toFixed(3));

  // Roller head plunges hard onto the envelope across the chop window (peaks cleanly at p=0.50)
  const chopEnvelope = Math.exp(-Math.pow((p - 0.5) / 0.16, 2));
  const rollerY = lerp(124, 246, chopEnvelope);
  rollerHead.setAttribute('transform', `translate(600, ${rollerY.toFixed(1)})`);

  // Compression springs stretch down with the plunging roller head
  springL.setAttribute('d', buildSpringPath(-40, rollerY - 38));
  springR.setAttribute('d', buildSpringPath(40, rollerY - 38));

  // Rotating drum grooves glide subtly inside rubber band
  const grooveShift = ((p * 84) % 20) - 10;
  drumGrooves.setAttribute('transform', `translate(${grooveShift.toFixed(1)}, 0)`);

  // Dramatic black ink mist spray & shock ring erupt at mid-chop (p≈0.50)
  const mistPulse = Math.exp(-Math.pow((p - 0.5) / 0.11, 2));
  mistHalo.setAttribute('opacity', (mistPulse * 0.85).toFixed(3));
  mistHalo.setAttribute('r', (62 + mistPulse * 48).toFixed(1));
  shockCircle.setAttribute('opacity', (mistPulse * 0.78).toFixed(3));
  shockCircle.setAttribute('r', (34 + (1 - mistPulse) * 44 + smooth(0.42, 0.6, p) * 32).toFixed(1));

  const spraySpread = smooth(0.36, 0.62, p);
  mistDrops.forEach((d, i) => {
    const el = mistEls[i];
    if (mistPulse < 0.03) {
      el.setAttribute('opacity', '0');
      return;
    }
    const x = d.dx * (0.45 + spraySpread * 1.05);
    const y = d.dy * (0.45 + spraySpread * 1.05) - 18;
    el.setAttribute('cx', x.toFixed(1));
    el.setAttribute('cy', y.toFixed(1));
    el.setAttribute('opacity', (mistPulse * 0.94).toFixed(3));
  });

  // HUD readouts
  const count = (p >= 0.34 ? 1 : 0) + (p >= 0.5 ? 1 : 0) + (p >= 0.66 ? 1 : 0);
  stampCounter.textContent = `${count} / 3`;

  if (count === 0) {
    statusText.textContent = 'Entering';
    lamp.style.background = '#d4a653';
  } else if (count < 3) {
    statusText.textContent = 'Chopping';
    lamp.style.background = '#e25e3e';
  } else {
    statusText.textContent = 'Cancelled';
    lamp.style.background = '#53b784';
  }
}

render(0);

const proxy = { p: 0 };

if (REDUCED) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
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

window.addEventListener('resize', () => ScrollTrigger.refresh());
