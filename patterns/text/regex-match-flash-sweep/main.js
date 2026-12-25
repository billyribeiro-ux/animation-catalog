import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const COLORS = {
  year: { solid: '#ffb84d', glow: 'rgba(255, 184, 77, 0.28)', fill: 'rgba(255, 184, 77, 0.14)', label: 'GROUP 1 · YEAR' },
  ref: { solid: '#38e8b0', glow: 'rgba(56, 232, 176, 0.28)', fill: 'rgba(56, 232, 176, 0.13)', label: 'GROUP 2 · STATION REF' },
  unit: { solid: '#ff5e3a', glow: 'rgba(255, 94, 58, 0.3)', fill: 'rgba(255, 94, 58, 0.15)', label: 'GROUP 3 · METRIC' },
};

const matches = [...document.querySelectorAll('.match')];
const total = matches.length;
const tokenGroups = Object.fromEntries(
  [...document.querySelectorAll('.tok-group')].map((el) => [el.dataset.group, el])
);

const matchCountEl = document.getElementById('match-count');
const engineStateEl = document.getElementById('engine-state');
const sweepPctEl = document.getElementById('sweep-pct');
const statusDot = document.getElementById('status-dot');
const activeRuleLabel = document.getElementById('active-rule-label');
const tokFlags = document.getElementById('tok-flags');
const progressFill = document.getElementById('progress-fill');
const cursorEl = document.getElementById('sweep-cursor');
const extractedStrip = document.getElementById('extracted-strip');

const cntEls = {
  year: document.getElementById('cnt-year'),
  ref: document.getElementById('cnt-ref'),
  unit: document.getElementById('cnt-unit'),
};

const traceSvg = document.getElementById('trace-svg');
const traceGlow = document.getElementById('trace-glow');
const traceLine = document.getElementById('trace-line');
const traceDotTop = document.getElementById('trace-dot-top');
const traceDotBot = document.getElementById('trace-dot-bot');

// Populate extracted ledger slots
const slots = matches.map((el) => {
  const slot = document.createElement('span');
  slot.className = 'slot';
  slot.textContent = el.dataset.tag;
  slot.dataset.label = el.querySelector('.match-text').textContent.trim();
  slot.dataset.group = el.dataset.group;
  extractedStrip.appendChild(slot);
  return slot;
});

function syncSvgBox() {
  traceSvg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
}
syncSvgBox();
window.addEventListener('resize', () => {
  syncSvgBox();
  render(lastP);
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
let lastP = 0;

function render(rawP) {
  const p = clamp01(rawP);
  lastP = p;

  const isIdle = p <= 0.01;
  const isDone = p >= 0.96;

  // Map p ∈ [0.02, 0.94] across 0..total so mid (p=0.5) lands cleanly flaring on match index 6 (AR-118)
  const norm = clamp01((p - 0.02) / 0.92);
  const sweepFloat = norm * total;
  const activeIdx = isIdle || isDone ? -1 : Math.min(total - 1, Math.floor(sweepFloat));
  const localFrac = sweepFloat - Math.floor(sweepFloat);

  const counts = { year: 0, ref: 0, unit: 0 };
  let lockedCount = 0;
  let activeGroup = null;
  let activeRect = null;

  matches.forEach((el, i) => {
    const group = el.dataset.group;
    const col = COLORS[group];
    const frame = el.querySelector('.match-frame');
    const tag = el.querySelector('.match-tag');
    const text = el.querySelector('.match-text');
    const slot = slots[i];

    const passed = isDone || (activeIdx >= 0 && i < activeIdx);
    const active = !isIdle && !isDone && i === activeIdx;

    if (passed || active) {
      counts[group] += 1;
      lockedCount += 1;
    }

    if (active) {
      activeGroup = group;
      const flare = 0.72 + 0.28 * Math.sin(localFrac * Math.PI);
      frame.style.opacity = '1';
      frame.style.background = col.fill;
      frame.style.boxShadow = `0 0 26px ${col.glow}, inset 0 0 12px ${col.glow}`;
      tag.style.opacity = '1';
      text.style.color = '#ffffff';
      text.style.textShadow = `0 0 18px ${col.solid}`;
      text.style.fontWeight = '600';

      slot.textContent = slot.dataset.label;
      slot.style.borderStyle = 'solid';
      slot.style.borderColor = col.solid;
      slot.style.color = '#ffffff';
      slot.style.background = col.fill;
      slot.style.boxShadow = `0 0 14px ${col.glow}`;

      activeRect = el.getBoundingClientRect();
    } else if (passed) {
      frame.style.opacity = '1';
      frame.style.background = col.fill;
      frame.style.boxShadow = isDone ? `0 0 10px ${col.glow}` : 'none';
      tag.style.opacity = isDone ? '0.96' : '0.78';
      text.style.color = col.solid;
      text.style.textShadow = 'none';
      text.style.fontWeight = '500';

      slot.textContent = slot.dataset.label;
      slot.style.borderStyle = 'solid';
      slot.style.borderColor = col.solid;
      slot.style.color = col.solid;
      slot.style.background = col.fill;
      slot.style.boxShadow = 'none';
    } else {
      frame.style.opacity = '0';
      frame.style.boxShadow = 'none';
      tag.style.opacity = '0';
      text.style.color = '';
      text.style.textShadow = 'none';
      text.style.fontWeight = '400';

      slot.textContent = el.dataset.tag;
      slot.style.borderStyle = 'dashed';
      slot.style.borderColor = 'rgba(235, 240, 248, 0.14)';
      slot.style.color = 'rgba(155, 165, 184, 0.35)';
      slot.style.background = 'rgba(15, 18, 25, 0.5)';
      slot.style.boxShadow = 'none';
    }
  });

  // Update regex console tokens in sync
  Object.entries(tokenGroups).forEach(([group, el]) => {
    const col = COLORS[group];
    const node = el.querySelector('.tok-node');
    const isLit = isDone || group === activeGroup;
    const isActiveOnly = !isDone && group === activeGroup;

    if (isActiveOnly) {
      el.style.color = '#ffffff';
      el.style.borderColor = col.solid;
      el.style.background = col.fill;
      el.style.boxShadow = `0 0 28px ${col.glow}, inset 0 0 14px ${col.glow}`;
      el.style.transform = 'translateY(-2px)';
      node.style.background = col.solid;
      node.style.borderColor = '#ffffff';
      node.style.boxShadow = `0 0 12px ${col.solid}`;
    } else if (isDone) {
      el.style.color = col.solid;
      el.style.borderColor = col.solid;
      el.style.background = col.fill;
      el.style.boxShadow = `0 0 16px ${col.glow}`;
      el.style.transform = 'translateY(0)';
      node.style.background = col.solid;
      node.style.borderColor = col.solid;
      node.style.boxShadow = `0 0 8px ${col.glow}`;
    } else if (counts[group] > 0) {
      el.style.color = col.solid;
      el.style.borderColor = 'rgba(235, 240, 248, 0.22)';
      el.style.background = 'rgba(11, 14, 19, 0.72)';
      el.style.boxShadow = 'none';
      el.style.transform = 'translateY(0)';
      node.style.background = col.solid;
      node.style.borderColor = col.solid;
      node.style.boxShadow = 'none';
    } else {
      el.style.color = '#8c96a8';
      el.style.borderColor = 'rgba(235, 240, 248, 0.1)';
      el.style.background = 'rgba(11, 14, 19, 0.6)';
      el.style.boxShadow = 'none';
      el.style.transform = 'translateY(0)';
      node.style.background = '#2b3242';
      node.style.borderColor = 'rgba(235, 240, 248, 0.22)';
      node.style.boxShadow = 'none';
    }
  });

  // Draw orthogonal SVG leader wire from active regex token node to flaring match
  if (activeGroup && activeRect) {
    const col = COLORS[activeGroup];
    const tokNode = tokenGroups[activeGroup].querySelector('.tok-node').getBoundingClientRect();
    const x1 = tokNode.left + tokNode.width / 2;
    const y1 = tokNode.top + tokNode.height / 2;
    const x2 = activeRect.left + activeRect.width / 2;
    const y2 = activeRect.top - 18;
    const midY = Math.round(y1 + (y2 - y1) * 0.42);
    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${midY} L ${x2.toFixed(1)} ${midY} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

    traceGlow.setAttribute('d', d);
    traceGlow.setAttribute('stroke', col.glow);
    traceGlow.setAttribute('opacity', '0.55');

    traceLine.setAttribute('d', d);
    traceLine.setAttribute('stroke', col.solid);
    traceLine.setAttribute('stroke-dasharray', '5 4');
    traceLine.setAttribute('opacity', '0.78');

    traceDotTop.setAttribute('cx', x1.toFixed(1));
    traceDotTop.setAttribute('cy', y1.toFixed(1));
    traceDotTop.setAttribute('fill', col.solid);
    traceDotTop.setAttribute('opacity', '1');

    traceDotBot.setAttribute('cx', x2.toFixed(1));
    traceDotBot.setAttribute('cy', y2.toFixed(1));
    traceDotBot.setAttribute('fill', col.solid);
    traceDotBot.setAttribute('opacity', '1');

    // Sweep cursor rides directly across the active match edge
    const cx = activeRect.left + activeRect.width * Math.min(1, 0.2 + localFrac * 0.8);
    const cy = activeRect.top + activeRect.height / 2;
    cursorEl.style.left = `${cx}px`;
    cursorEl.style.top = `${cy}px`;
    cursorEl.style.setProperty('--cursor-color', col.solid);
    cursorEl.style.setProperty('--cursor-glow', col.glow);
    cursorEl.style.opacity = '1';
  } else {
    traceGlow.setAttribute('opacity', '0');
    traceLine.setAttribute('opacity', '0');
    traceDotTop.setAttribute('opacity', '0');
    traceDotBot.setAttribute('opacity', '0');
    cursorEl.style.opacity = '0';
  }

  // Telemetry & bottom bar
  matchCountEl.textContent = `${String(lockedCount).padStart(2, '0')} / ${total}`;
  sweepPctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  cntEls.year.textContent = `${counts.year}/4`;
  cntEls.ref.textContent = `${counts.ref}/4`;
  cntEls.unit.textContent = `${counts.unit}/4`;
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  if (isIdle) {
    engineStateEl.textContent = 'IDLE';
    activeRuleLabel.textContent = 'Awaiting pass';
    statusDot.style.background = '#768092';
    statusDot.style.boxShadow = 'none';
    tokFlags.style.color = '#9ba5b8';
  } else if (isDone) {
    engineStateEl.textContent = 'INDEXED';
    activeRuleLabel.textContent = '12 spans locked · 3 groups active';
    statusDot.style.background = '#38e8b0';
    statusDot.style.boxShadow = '0 0 10px rgba(56, 232, 176, 0.7)';
    tokFlags.style.color = '#38e8b0';
  } else {
    const col = COLORS[activeGroup];
    engineStateEl.textContent = 'SCANNING';
    activeRuleLabel.textContent = `${col.label} · MATCH ${lockedCount}/${total}`;
    statusDot.style.background = col.solid;
    statusDot.style.boxShadow = `0 0 10px ${col.solid}`;
    tokFlags.style.color = col.solid;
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
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
