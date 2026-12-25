import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const OPEN_PORTION = 0.56;
const DROP_START = 0.24;
const DROP_END = 0.96;

const LINE_1 = [
  { latin: 'Dum', english: 'while', morph: 'CONJ' },
  { latin: 'loquimur,', english: 'we speak,', morph: 'V · 1PL PRS' },
  { latin: 'fugerit', english: 'will have fled', morph: 'V · 3SG FUT.PF' },
  { latin: 'invida', english: 'envious', morph: 'ADJ · F.SG.NOM' },
  { latin: 'aetas:', english: 'time;', morph: 'N · F.SG.NOM' },
];

const LINE_2 = [
  { latin: 'carpe', english: 'pluck', morph: 'V · 2SG IMP' },
  { latin: 'diem,', english: 'the day,', morph: 'N · M.SG.ACC' },
  { latin: 'quam', english: 'as', morph: 'ADV · REL' },
  { latin: 'minimum', english: 'little as can be', morph: 'ADJ · SUP.ACC' },
  { latin: 'credula', english: 'trusting', morph: 'ADJ · F.SG.NOM' },
  { latin: 'postero.', english: 'the next.', morph: 'ADJ · M.SG.DAT' },
];

function buildLine(container, items) {
  const nodes = [];
  items.forEach((item) => {
    const token = document.createElement('div');
    token.className = 'token';
    token.innerHTML = `
      <div class="latin-cell">
        <span class="latin-word">${item.latin}</span>
        <span class="slot-tick" aria-hidden="true"></span>
        <span class="slot-progress-rule" aria-hidden="true"></span>
      </div>
      <div class="gloss-slot">
        <div class="gloss-inner">
          <span class="english-word">${item.english}</span>
          <span class="morph-tag">${item.morph}</span>
        </div>
      </div>
    `;
    container.appendChild(token);
    nodes.push(token);
  });
  return nodes;
}

const line1Tokens = buildLine(document.getElementById('line1'), LINE_1);
const line2Tokens = buildLine(document.getElementById('line2'), LINE_2);
const tokens = [...line1Tokens, ...line2Tokens];

const glossCountEl = document.getElementById('glossCount');
const phaseLabelEl = document.getElementById('phaseLabel');
const fluentBandEl = document.getElementById('fluentBand');
const progressFillEl = document.getElementById('progressFill');
const scrollHintEl = document.getElementById('scrollHint');

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function render(progress) {
  const p = clamp01(progress);
  progressFillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  const total = tokens.length;
  // Spread token windows across 0.04..0.88 so p=0 is completely bare,
  // p=0.5 has line 1 settled + line 2 actively opening & dropping, and p=1 is locked.
  const startGlobal = 0.04;
  const endGlobal = 0.88;
  const spanPerToken = (endGlobal - startGlobal) / total;
  const windowWidth = spanPerToken * 1.9;

  let settled = 0;

  tokens.forEach((el, i) => {
    const start = startGlobal + i * spanPerToken;
    const local = clamp01((p - start) / windowWidth);

    const openRaw = clamp01(local / OPEN_PORTION);
    const open = easeOutCubic(openRaw);

    const dropRaw = clamp01((local - DROP_START) / (DROP_END - DROP_START));
    const drop = easeOutQuart(dropRaw);

    // Subtle warm emphasis pulse while the word is actively sliding into its slot
    const active = local > 0 && local < 1 ? Math.sin(local * Math.PI) : 0;

    el.style.setProperty('--open', open.toFixed(4));
    el.style.setProperty('--drop', drop.toFixed(4));
    el.style.setProperty('--active', active.toFixed(4));

    if (local >= 0.72) settled += 1;
  });

  // Fluent translation fades in neatly between 0.84 and 0.98
  const fluentT = easeOutCubic(clamp01((p - 0.84) / 0.14));
  fluentBandEl.style.opacity = fluentT.toFixed(3);
  fluentBandEl.style.transform = `translateY(${((1 - fluentT) * 12).toFixed(2)}px)`;

  glossCountEl.textContent = String(settled).padStart(2, '0');

  if (p < 0.04) {
    phaseLabelEl.textContent = 'Source Only';
    scrollHintEl.textContent = 'Scroll to open apparatus';
  } else if (p < 0.9) {
    phaseLabelEl.textContent = 'Aligning Glosses';
    scrollHintEl.textContent = `${settled} of ${total} columns served`;
  } else {
    phaseLabelEl.textContent = 'Apparatus Complete';
    scrollHintEl.textContent = 'Full double line aligned';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
