import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// Build physical tumbler rate wheels: $ | 1 | . | 4 | 2
const wheelsGroup = document.getElementById('wheelsGroup');
const wheelConfigs = [
  { x: 485, chars: ['$', '$', '$'], targetIndex: 1, fontSize: 22, color: '#9aa4b4' },
  { x: 526, chars: ['0', '1', '2', '3'], targetIndex: 1, fontSize: 28, color: '#f7f9fc' },
  { x: 557, chars: ['.', '.', '.'], targetIndex: 1, fontSize: 28, color: '#f7f9fc' },
  { x: 583, chars: ['2', '3', '4', '5'], targetIndex: 2, fontSize: 28, color: '#f7f9fc' },
  { x: 616, chars: ['0', '1', '2', '3'], targetIndex: 2, fontSize: 28, color: '#f7f9fc' },
];

const wheelDrums = wheelConfigs.map((cfg) => {
  const g = el('g', {}, wheelsGroup);
  cfg.chars.forEach((ch, idx) => {
    const t = el(
      'text',
      {
        x: cfg.x,
        y: 145 + (idx - cfg.targetIndex) * 32,
        'text-anchor': 'middle',
        fill: cfg.color,
        'font-size': cfg.fontSize,
        'font-weight': '800',
        'font-family': 'sans-serif',
      },
      g
    );
    t.textContent = ch;
  });
  return g;
});

// Build translating grip grooves inside upper & lower rubber rollers
const upperGrooves = document.getElementById('upperGrooves');
const lowerGrooves = document.getElementById('lowerGrooves');
const grooveLinesU = [];
const grooveLinesL = [];
for (let i = -2; i <= 16; i++) {
  grooveLinesU.push(
    el(
      'line',
      {
        x1: 454 + i * 11,
        y1: 198,
        x2: 454 + i * 11,
        y2: 222,
        stroke: '#0a0b0d',
        'stroke-width': 3.2,
      },
      upperGrooves
    )
  );
  grooveLinesL.push(
    el(
      'line',
      {
        x1: 526 + i * 11,
        y1: 330,
        x2: 526 + i * 11,
        y2: 352,
        stroke: '#0a0b0d',
        'stroke-width': 3.2,
      },
      lowerGrooves
    )
  );
}

// Build 4 cream cotton envelopes with authentic addresses & clipped red ink wavy-line indicium
const envelopesLayer = document.getElementById('envelopesLayer');
const recipients = [
  { to: 'A. Mercer Studio', street: '412 Mercer St, Suite 4B', city: 'New York, NY 10012' },
  { to: 'Hollis Press Archive', street: '88 Canal Boulevard', city: 'Boston, MA 02114' },
  { to: 'Northlight Editions', street: '219 Alder Ave NW', city: 'Portland, OR 97209' },
  { to: 'Sora Paperworks', street: '1504 Mission St', city: 'San Francisco, CA 94103' },
];

const ENV_W = 286;
const ENV_H = 104;
const stampRects = [
  document.getElementById('stampRect0'),
  document.getElementById('stampRect1'),
  document.getElementById('stampRect2'),
  document.getElementById('stampRect3'),
];

const envelopeNodes = recipients.map((r, i) => {
  const g = el('g', { filter: 'url(#envShadow)' }, envelopesLayer);

  // Cotton envelope body
  el(
    'rect',
    {
      x: 0,
      y: 0,
      width: ENV_W,
      height: ENV_H,
      rx: 3,
      fill: 'url(#paperGrad)',
      stroke: '#c8c0b1',
      'stroke-width': 1.2,
    },
    g
  );

  // Subtle folded envelope flap seam hints
  el(
    'path',
    {
      d: `M2 2 L${ENV_W / 2} 42 L${ENV_W - 2} 2`,
      stroke: '#dfd7c7',
      'stroke-width': 1,
      fill: 'none',
    },
    g
  );

  // Return address (top-left, compact to leave crisp gap before red ink waves)
  const ret1 = el('text', { x: 14, y: 17, fill: '#6d6961', 'font-size': 6.4, 'font-weight': '700', 'font-family': 'sans-serif', 'letter-spacing': '0.06em' }, g);
  ret1.textContent = 'PRECISION POST';
  const ret2 = el('text', { x: 14, y: 26, fill: '#8a857c', 'font-size': 5.8, 'font-family': 'sans-serif' }, g);
  ret2.textContent = '100 COMMERCE WAY';

  // Recipient address block
  const a1 = el('text', { x: 24, y: 62, fill: '#1e1d1b', 'font-size': 10.5, 'font-weight': '700', 'font-family': 'sans-serif' }, g);
  a1.textContent = r.to;
  const a2 = el('text', { x: 24, y: 76, fill: '#4f4c46', 'font-size': 8.5, 'font-family': 'sans-serif' }, g);
  a2.textContent = r.street;
  const a3 = el('text', { x: 24, y: 89, fill: '#4f4c46', 'font-size': 8.5, 'font-family': 'sans-serif' }, g);
  a3.textContent = r.city;

  // Faint bottom barcode rule
  el('rect', { x: 24, y: 95, width: 88, height: 2, rx: 1, fill: '#d6cfc2' }, g);

  // Red ink wavy-line indicium (top-right corner), revealed left->right via clipPath as it clears the ink die
  const stampX = ENV_W - 184;
  const stampY = 6;
  const stampWrap = el('g', { 'clip-path': `url(#stampClip${i})` }, g);
  el('use', { href: '#indiciumMark', x: stampX, y: stampY }, stampWrap);

  return { g, stampX, stampY };
});

// UI elements
const rateReadout = document.getElementById('rateReadout');
const countReadout = document.getElementById('countReadout');
const stageReadout = document.getElementById('stageReadout');
const leftTrayLabel = document.getElementById('leftTrayLabel');
const rightTrayLabel = document.getElementById('rightTrayLabel');
const batchCounter = document.getElementById('batchCounter');
const statusLed = document.getElementById('statusLed');
const ledLabel = document.getElementById('ledLabel');
const inkGlow = document.getElementById('inkGlow');
const inkDieHead = document.getElementById('inkDieHead');
const phaseFooter = document.getElementById('phaseFooter');
const progressFill = document.getElementById('progressFill');
const inkReadout = document.getElementById('inkReadout');

// Per-envelope travel windows tuned so at t = 0.5:
// env 0 is fully delivered & franked on right tray
// env 1 is DRAMATICALLY mid-feed directly across the rollers with waves printing across its corner
// env 2 & 3 are advancing on the left tray!
const windows = [
  { start: 0.08, end: 0.34 },
  { start: 0.32, end: 0.66 },
  { start: 0.58, end: 0.84 },
  { start: 0.72, end: 0.96 },
];

// Rest positions (left fanned queue -> right fanned stack)
const LEFT_POS = [
  { x: 96, y: 214, rot: -1.6 },
  { x: 84, y: 210, rot: 0.8 },
  { x: 74, y: 205, rot: -0.9 },
  { x: 64, y: 200, rot: 1.4 },
];

const RIGHT_POS = [
  { x: 780, y: 214, rot: 1.5 },
  { x: 792, y: 209, rot: -0.8 },
  { x: 804, y: 204, rot: 1.1 },
  { x: 816, y: 199, rot: -0.5 },
];

const DIE_WORLD_X = 640;

function render(t) {
  progressFill.style.width = `${(t * 100).toFixed(1)}%`;

  // Subtle initial wheel lock settle (by t=0 already reading $1.42 cleanly, slight crisp micro-detent during first beat)
  const wheelSettle = Math.sin(clamp01(t / 0.14) * Math.PI) * 0; // locked clean at $1.42
  wheelDrums.forEach((drum, idx) => {
    // At t=0 show crisp $1.42 locked, add tiny vertical detent nudge only during dial pulse
    const nudge = idx === 3 || idx === 4 ? wheelSettle * 2 : 0;
    drum.setAttribute('transform', `translate(0, ${nudge.toFixed(2)})`);
  });

  // Roller spin proportional to scroll progress while feeding
  const spinOffset = ((t * 180) % 11);
  grooveLinesU.forEach((line, idx) => {
    const x = 454 + (idx - 2) * 11 + spinOffset;
    line.setAttribute('x1', x.toFixed(1));
    line.setAttribute('x2', x.toFixed(1));
  });
  grooveLinesL.forEach((line, idx) => {
    const x = 526 + (idx - 2) * 11 + spinOffset;
    line.setAttribute('x1', x.toFixed(1));
    line.setAttribute('x2', x.toFixed(1));
  });

  let completed = 0;
  let queued = 0;
  let stampingActive = 0;

  // Order z-stack dynamically so the active top/front envelope always reads crisply
  envelopeNodes.forEach(({ g, stampX, stampY }, i) => {
    const w = windows[i];
    const p = clamp01((t - w.start) / (w.end - w.start));
    const eased = easeInOutCubic(p);

    if (p <= 0.02) queued += 1;
    if (p >= 0.96) completed += 1;

    const startP = LEFT_POS[i];
    const endP = RIGHT_POS[i];

    // Feed height aligns squarely through the chrome meter throat (y = 212)
    const inThroat = Math.sin(Math.min(1, p * 1.15) * Math.PI);
    const x = startP.x + (endP.x - startP.x) * eased;
    const y = startP.y + (endP.y - startP.y) * eased + inThroat * 4;
    const rot = (startP.rot * (1 - Math.min(1, p * 2.5)) + endP.rot * Math.max(0, (p - 0.6) / 0.4));

    g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(2)}, ${ENV_W / 2}, ${ENV_H / 2})`);

    // Print the wavy-line red ink indicium progressively as the envelope's stamp area crosses the die drum
    // In envelope coords, the right edge of the stamp is (stampX + 178). Die prints right-to-left or left-to-right under drum:
    const stampWorldLeft = x + stampX;
    const printedWidth = Math.max(0, Math.min(182, DIE_WORLD_X - stampWorldLeft + 18));
    const rect = stampRects[i];
    const isActuallyFeeding = p > 0.04;
    const revealW = p >= 0.9 ? 186 : isActuallyFeeding ? printedWidth : 0;

    rect.setAttribute('x', String(stampX - 2));
    rect.setAttribute('y', String(stampY - 4));
    rect.setAttribute('width', revealW.toFixed(1));
    rect.setAttribute('height', '68');

    if (revealW > 8 && revealW < 180) {
      stampingActive = 1;
    }
  });

  // Ink die bounce + subtle crimson contact line during active stamping
  inkGlow.setAttribute('opacity', (stampingActive * 0.14).toFixed(3));
  inkDieHead.setAttribute('transform', `translate(652, ${(208 + stampingActive * 5).toFixed(1)})`);

  // Telemetry & chrome readouts
  rateReadout.textContent = '$1.42';
  const countVal = Math.min(4, completed + (stampingActive ? 1 : 0));
  countReadout.textContent = `${completed} / 4`;
  batchCounter.textContent = String(completed).padStart(4, '0');
  leftTrayLabel.textContent = queued > 0 ? `FEED QUEUE · ${queued} READY` : 'QUEUE EMPTY';
  rightTrayLabel.textContent = `FRANKED STACK · ${completed} DONE`;
  inkReadout.textContent =
    completed === 4
      ? 'Red ink · 4 impressions'
      : stampingActive
        ? `Red ink · ${completed} done · 1 printing`
        : `Red ink · ${completed} impressions`;

  if (t >= 0.9) {
    stageReadout.textContent = 'Complete';
    stageReadout.className = 'tel-val is-emerald';
    statusLed.setAttribute('fill', '#17a367');
    ledLabel.textContent = 'DONE';
    phaseFooter.textContent = 'Phase 03 · All 4 envelopes franked in red ink';
  } else if (t >= 0.14) {
    stageReadout.textContent = 'Mid-Feed';
    stageReadout.className = 'tel-val is-red';
    statusLed.setAttribute('fill', '#17a367');
    ledLabel.textContent = 'FEED';
    phaseFooter.textContent = `Phase 02 · Feeding envelope ${Math.min(4, countVal)} through rollers`;
  } else {
    stageReadout.textContent = 'Value Set';
    stageReadout.className = 'tel-val is-amber';
    statusLed.setAttribute('fill', '#d98216');
    ledLabel.textContent = 'READY';
    phaseFooter.textContent = 'Phase 01 · Rate wheels locked at $1.42';
  }
}

const proxy = { t: 0 };
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

render(0);

if (prefersReduced) {
  proxy.t = 1;
  render(1);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
    onUpdate: () => render(proxy.t),
  });
}
