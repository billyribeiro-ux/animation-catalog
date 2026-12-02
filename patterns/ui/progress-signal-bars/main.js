/**
 * Signal strength bars rising: stepped signal bars ascend with springy scaleY fills as
 * uplink strength climbs from weak acquisition to full 5-bar lock, paired with dBm and
 * throughput telemetry plus staggered satellite mini-meters.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_INTERVAL = 0.42; // seconds between each rising bar level
const BAR_RISE = 0.36; // seconds for an individual bar to spring upright
const HOLD_DURATION = 1.0; // seconds to hold at 5/5 optimal lock before re-scanning
const BAR_EASE = 'back.out(1.6)';
const LEVELS = [
  { bars: 1, dbm: -92, mbps: 84, ping: 42, loss: '2.1%', label: 'Acquiring', color: '#d97706', bg: '#fef3c7' },
  { bars: 2, dbm: -80, mbps: 210, ping: 28, loss: '0.9%', label: 'Fair Link', color: '#ca8a04', bg: '#fef9c3' },
  { bars: 3, dbm: -68, mbps: 460, ping: 17, loss: '0.3%', label: 'Good Link', color: '#0891b2', bg: '#cffafe' },
  { bars: 4, dbm: -57, mbps: 740, ping: 11, loss: '0.1%', label: 'Strong Lock', color: '#0284c7', bg: '#e0f2fe' },
  { bars: 5, dbm: -46, mbps: 960, ping: 6, loss: '0.0%', label: 'Optimal · 5G', color: '#059669', bg: '#d1fae5' },
];
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const bars = [...document.querySelectorAll('[data-bar]')];
const dbmEl = document.querySelector('[data-dbm]');
const countEl = document.querySelector('[data-bars-count]');
const badgeEl = document.querySelector('[data-badge]');
const mbpsEl = document.querySelector('[data-mbps]');
const pingEl = document.querySelector('[data-ping]');
const lossEl = document.querySelector('[data-loss]');
const nodes = [...document.querySelectorAll('[data-node]')].map((el, i) => ({
  offset: i === 0 ? 0 : i === 1 ? -1 : 1,
  dbmEl: el.querySelector('[data-node-dbm]'),
  fills: [...el.querySelectorAll('.mini-fill')],
}));
const modeBtns = [...document.querySelectorAll('[data-mode]')];

const telemetry = { dbm: -92, mbps: 84, ping: 42 };
let activeIndex = -1;

function applyLevel(index) {
  const cfg = LEVELS[index];
  if (!cfg || index === activeIndex) return;
  activeIndex = index;

  bars.forEach((bar, i) => {
    const on = i < cfg.bars;
    gsap.to(bar, {
      scaleY: on ? 1 : 0,
      backgroundColor: cfg.color,
      duration: BAR_RISE,
      ease: on ? BAR_EASE : 'power2.in',
      overwrite: 'auto',
    });
  });

  badgeEl.textContent = cfg.label;
  badgeEl.style.color = cfg.color;
  badgeEl.style.background = cfg.bg;
  countEl.textContent = `${cfg.bars} of 5 bars locked`;
  lossEl.textContent = cfg.loss;

  gsap.to(telemetry, {
    dbm: cfg.dbm,
    mbps: cfg.mbps,
    ping: cfg.ping,
    duration: 0.34,
    ease: 'power2.out',
    overwrite: 'auto',
    onUpdate() {
      dbmEl.textContent = `${Math.round(telemetry.dbm)} dBm`;
      mbpsEl.textContent = `${Math.round(telemetry.mbps)} Mbps`;
      pingEl.textContent = `${Math.round(telemetry.ping)} ms`;
    },
  });

  nodes.forEach((node) => {
    const count = Math.max(1, Math.min(5, cfg.bars + node.offset));
    const nodeDbm = cfg.dbm - node.offset * 6;
    node.dbmEl.textContent = `${nodeDbm} dBm`;
    node.fills.forEach((fill, i) => {
      gsap.to(fill, {
        scaleY: i < count ? 1 : 0,
        backgroundColor: cfg.color,
        duration: 0.3,
        delay: i * 0.03,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
  });
}

// Drive the sweeping signal lock on a continuous timeline so frames advance predictably.
const sweep = { stage: 0 };
const scanTimeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });
scanTimeline.fromTo(
  sweep,
  { stage: 0 },
  {
    stage: LEVELS.length - 0.01,
    duration: STEP_INTERVAL * LEVELS.length,
    ease: 'none',
    onUpdate() {
      applyLevel(Math.min(LEVELS.length - 1, Math.floor(sweep.stage)));
    },
  },
);

applyLevel(0);

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
    const mode = btn.dataset.mode;
    if (mode === 'scan') {
      activeIndex = -1;
      scanTimeline.restart();
    } else if (mode === 'weak') {
      scanTimeline.pause();
      applyLevel(1);
    } else {
      scanTimeline.pause();
      applyLevel(4);
    }
  });
});
