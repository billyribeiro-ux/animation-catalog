import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const sheet = document.getElementById('sheet');
const phaseLabel = document.getElementById('phaseLabel');
const stackLabel = document.getElementById('stackLabel');
const tensionReadout = document.getElementById('tensionReadout');

const CARD_W = 244;
const CARD_H = 98;

// Three callout cards: start stacked in bottom-left, fly to clear stations around the espresso drawing
const specs = [
  {
    id: 0,
    el: document.getElementById('card-0'),
    thread: document.getElementById('thread-0'),
    eq: document.getElementById('eq-0'),
    side: 'left',
    anchor: { x: 476, y: 232 },
    start: { x: 64, y: 516, rot: -2.6 },
    end: { x: 68, y: 184, rot: 0 },
    tStart: 0.04,
    tArrive: 0.30,
    wobbleCenter: 0.38,
    wobbleSpan: 0.14,
    wobbleAmp: 19,
    slackSag: 64,
    settledSag: 14,
  },
  {
    id: 1,
    el: document.getElementById('card-1'),
    thread: document.getElementById('thread-1'),
    eq: document.getElementById('eq-1'),
    side: 'right',
    anchor: { x: 696, y: 304 },
    start: { x: 78, y: 536, rot: 1.6 },
    end: { x: 966, y: 184, rot: 0 },
    tStart: 0.45,
    tArrive: 0.69,
    wobbleCenter: 0.72,
    wobbleSpan: 0.11,
    wobbleAmp: 18,
    slackSag: 72,
    settledSag: 16,
  },
  {
    id: 2,
    el: document.getElementById('card-2'),
    thread: document.getElementById('thread-2'),
    eq: document.getElementById('eq-2'),
    side: 'right',
    anchor: { x: 798, y: 478 },
    start: { x: 92, y: 556, rot: 3.8 },
    end: { x: 966, y: 446, rot: 0 },
    tStart: 0.64,
    tArrive: 0.88,
    wobbleCenter: 0.88,
    wobbleSpan: 0.09,
    wobbleAmp: 16,
    slackSag: 78,
    settledSag: 14,
  },
];

function fitSheet() {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  sheet.style.transform = `scale(${s.toFixed(4)})`;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// Smooth cubic ease with subtle overshoot on arrival so the card springs into its anchor
function easeSpringOut(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Build a smooth elastic thread path between pin anchor and card edge socket
function buildThreadPath(ax, ay, sx, sy, sag, wobbleAmp, wobblePhase) {
  const dx = sx - ax;
  const dy = sy - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const samples = 28;
  let d = '';
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const envelope = Math.sin(u * Math.PI);
    // Catenary sag + damped standing-wave transverse ripple
    const droop = sag * Math.sin(u * Math.PI);
    const wave = wobbleAmp * envelope * Math.sin(u * Math.PI * 5 + wobblePhase);
    const px = ax + dx * u + nx * wave;
    const py = ay + dy * u + droop + ny * wave;
    d += i === 0 ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  return d;
}

const proxy = { p: 0 };

function render() {
  const p = clamp01(proxy.p);
  let anchoredCount = 0;
  let peakWobble = 0;

  specs.forEach((s) => {
    const rawU = clamp01((p - s.tStart) / (s.tArrive - s.tStart));
    const travel = easeSpringOut(rawU);

    // Subtle live elastic overshoot dip right during Card 1's taut wobble window
    const wobbleDist = (p - s.wobbleCenter) / s.wobbleSpan;
    const wobbleEnv = Math.exp(-wobbleDist * wobbleDist * 2.4);
    const wobbleAmp = s.wobbleAmp * wobbleEnv * (rawU > 0.55 ? 1 : 0);
    const wobblePhase = (p - s.tArrive) * 44;

    if (rawU >= 0.92) anchoredCount++;
    peakWobble = Math.max(peakWobble, wobbleAmp);

    const x = s.start.x + (s.end.x - s.start.x) * travel;
    const y = s.start.y + (s.end.y - s.start.y) * travel;
    const rot = s.start.rot + (s.end.rot - s.start.rot) * rawU;

    s.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;

    // Card socket world coordinate follows the card's transform & rotation;
    // right-side cards attach on the right edge while waiting in the bottom-left corner
    // so threads never cross over the card face before launch.
    const rad = (rot * Math.PI) / 180;
    const attachSide = s.side === 'left' || rawU < 0.25 ? 1 : -1;
    const localX = attachSide * CARD_W * 0.5;
    const cx = x + CARD_W * 0.5;
    const cy = y + CARD_H * 0.5;
    const sx = cx + localX * Math.cos(rad);
    const sy = cy + localX * Math.sin(rad);

    const socketEl = s.el.querySelector('.card-socket');
    if (s.side === 'right') {
      socketEl.style.left = attachSide === 1 ? 'auto' : '-6px';
      socketEl.style.right = attachSide === 1 ? '-6px' : 'auto';
    }

    // Sag transitions from deep slack droop to taut during wobble, settling into a calm catenary
    let sag;
    if (s.id === 1 && rawU < 0.08) {
      // Loop gracefully under the machine base while waiting on the stack
      sag = 94;
    } else if (s.id === 2 && rawU < 0.08) {
      sag = 104;
    } else {
      const baseSag = s.slackSag + (s.settledSag - s.slackSag) * rawU;
      sag = baseSag * (1 - Math.min(0.85, wobbleEnv * 0.85));
    }

    s.thread.setAttribute(
      'd',
      buildThreadPath(s.anchor.x, s.anchor.y, sx, sy, sag, wobbleAmp, wobblePhase),
    );

    // Show faint equilibrium reference line when the thread is visibly taut and wobbling
    s.eq.setAttribute('x1', s.anchor.x.toFixed(1));
    s.eq.setAttribute('y1', s.anchor.y.toFixed(1));
    s.eq.setAttribute('x2', sx.toFixed(1));
    s.eq.setAttribute('y2', sy.toFixed(1));
    s.eq.setAttribute('opacity', (wobbleEnv * 0.68).toFixed(3));
  });

  // Hide stack label once all three cards have departed
  stackLabel.style.opacity = p > 0.72 ? '0' : '1';

  if (anchoredCount === 0) {
    phaseLabel.textContent = 'Annotations Queued · 0 / 3';
    tensionReadout.textContent = 'Thread Tension · Slack';
  } else if (anchoredCount < 3) {
    phaseLabel.textContent = `Anchored · ${anchoredCount} / 3`;
    tensionReadout.textContent =
      peakWobble > 4 ? 'Thread Tension · Taut / Wobbling' : 'Thread Tension · Elastic';
  } else {
    phaseLabel.textContent = 'All Anchored · 3 / 3';
    tensionReadout.textContent =
      peakWobble > 5 ? 'Thread Tension · Settling' : 'Thread Tension · Settled';
  }
}

fitSheet();
render();

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: render,
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.6,
  },
});

window.addEventListener('resize', () => {
  fitSheet();
  ScrollTrigger.refresh();
  render();
});
