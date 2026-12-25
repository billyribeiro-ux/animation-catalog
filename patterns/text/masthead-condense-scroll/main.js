import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Knobs
const SCRUB = 0.55;
const FULL_HEIGHT = 286;
const BAR_HEIGHT = 58;
const DOCK_FONT_PX = 24;

const shell = document.getElementById('masthead-shell');
const utilityRow = document.getElementById('utility-row');
const topRuleOuter = document.getElementById('top-rule-outer');
const topRuleInner = document.getElementById('top-rule-inner');
const botRuleInner = document.getElementById('bot-rule-inner');
const wordmark = document.getElementById('wordmark');
const metaStrip = document.getElementById('meta-strip');
const stickyNav = document.getElementById('sticky-nav');
const stickyRight = document.getElementById('sticky-right');
const readingProgress = document.getElementById('reading-progress');
const paperBody = document.getElementById('paper-body');

// Measure exact wordmark geometry so monumental->top-left dock is exact at every viewport width
let geom = {
  homeX: 0,
  homeY: 74,
  dockX: 48,
  dockY: 16,
  dockScale: 0.2,
};

function measure() {
  const vw = window.innerWidth;
  const padX = Math.max(24, Math.min(68, vw * 0.048));
  const fs = parseFloat(getComputedStyle(wordmark).fontSize) || 120;

  // Temporarily clear transform to read natural box width/height
  const prev = wordmark.style.transform;
  wordmark.style.transform = 'none';
  const rect = wordmark.getBoundingClientRect();
  wordmark.style.transform = prev;

  const w = rect.width || fs * 6.2;
  const h = rect.height || fs * 0.92;

  const dockScale = Math.min(0.45, Math.max(0.16, DOCK_FONT_PX / fs));
  const dockH = h * dockScale;

  geom = {
    homeX: (vw - w) * 0.5,
    homeY: 54 + (170 - h) * 0.5,
    dockX: padX,
    dockY: (BAR_HEIGHT - dockH) * 0.5,
    dockScale,
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Timeline across p in [0, 1]:
// 0.00 : Monumental masthead (286px), cities/price, double rules, huge centered serif wordmark, date strip
// 0.00 -> 0.84 : Seamless condensation into 58px compact sticky bar (p=0.50 shows dramatic mid-collapse!)
// 0.84 -> 1.00 : Sticky bar locked, lead essay glides slightly further up under the pinned header
function render(rawP) {
  const p = clamp01(rawP);
  const collapse = smooth(clamp01(p / 0.84));
  const earlyDrop = smooth(clamp01(p / 0.62));
  const lateNav = smooth(clamp01((p - 0.58) / 0.28));

  // Header height condenses cleanly from 286px down to 58px
  const curH = lerp(FULL_HEIGHT, BAR_HEIGHT, collapse);
  shell.style.height = `${curH.toFixed(1)}px`;
  shell.style.boxShadow = collapse > 0.25
    ? `0 8px 28px rgba(21, 20, 18, ${(collapse * 0.09).toFixed(3)})`
    : 'none';

  // Top utility row (cities, volume, price £3.50) rises up and drops away
  utilityRow.style.opacity = (1 - earlyDrop).toFixed(3);
  utilityRow.style.transform = `translate3d(0, ${lerp(0, -24, earlyDrop).toFixed(1)}px, 0)`;

  // Date & section strip drops downward out of the collapsing frame and fades
  metaStrip.style.opacity = (1 - smooth(p / 0.66)).toFixed(3);
  metaStrip.style.transform = `translate3d(0, ${lerp(0, -142, collapse).toFixed(1)}px, 0)`;

  // Double hairline rules collapse toward the bar top/bottom edges and fade out
  const ruleFade = 1 - smooth((p - 0.22) / 0.52);
  topRuleOuter.style.opacity = ruleFade.toFixed(3);
  topRuleOuter.style.transform = `translate3d(0, ${lerp(0, -40, collapse).toFixed(1)}px, 0)`;

  topRuleInner.style.opacity = ruleFade.toFixed(3);
  topRuleInner.style.transform = `translate3d(0, ${lerp(0, -46, collapse).toFixed(1)}px, 0)`;

  botRuleInner.style.opacity = (1 - smooth((p - 0.20) / 0.54)).toFixed(3);
  botRuleInner.style.transform = `translate3d(0, ${lerp(0, -172, collapse).toFixed(1)}px, 0)`;

  // Wordmark shrinks smoothly and glides to top-left dock
  const wx = lerp(geom.homeX, geom.dockX, collapse);
  const wy = lerp(geom.homeY, geom.dockY, collapse);
  const ws = lerp(1, geom.dockScale, collapse);
  wordmark.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) scale(${ws.toFixed(4)})`;

  // Compact sticky navigation & right issue pill fade in cleanly once wordmark clears center
  stickyNav.style.opacity = lateNav.toFixed(3);
  stickyNav.style.transform = `translate3d(-50%, ${lerp(12, 0, lateNav).toFixed(1)}px, 0)`;

  stickyRight.style.opacity = lateNav.toFixed(3);
  stickyRight.style.transform = `translate3d(0, ${lerp(12, 0, lateNav).toFixed(1)}px, 0)`;

  // Subtle crimson reading-progress rule along bottom of docked sticky bar
  readingProgress.style.opacity = smooth((p - 0.45) / 0.25).toFixed(3);
  readingProgress.style.transform = `scaleX(${p.toFixed(4)})`;

  // Broadsheet editorial lead story rises into full reading view with generous clearance below the 58px bar
  const bodyShift = lerp(0, -228, collapse);
  paperBody.style.transform = `translate3d(0, ${bodyShift.toFixed(1)}px, 0)`;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

function init() {
  measure();
  if (reduceMotion) {
    render(1);
    return;
  }
  render(0);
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

document.fonts.ready.then(init);

window.addEventListener('resize', () => {
  measure();
  render(reduceMotion ? 1 : proxy.p);
  ScrollTrigger.refresh();
});
