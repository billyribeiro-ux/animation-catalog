import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const redCirclePath = document.getElementById('redCirclePath');
const redSlashPath = document.getElementById('redSlashPath');
const redCaretPath = document.getElementById('redCaretPath');
const redLeaderPath = document.getElementById('redLeaderPath');
const redMarksGroup = document.getElementById('redMarksGroup');
const waxDust = document.getElementById('waxDust');

const pencilRig = document.getElementById('pencilRig');
const marginFixGroup = document.getElementById('marginFixGroup');
const reinkBar = document.getElementById('reinkBar');
const correctedGroup = document.getElementById('correctedGroup');
const wrongFigure = document.getElementById('wrongFigure');

const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('statusDot');
const pctBadge = document.getElementById('pctBadge');

const prepStroke = (el) => {
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  return len;
};

const circleLen = prepStroke(redCirclePath);
const slashLen = prepStroke(redSlashPath);
const caretLen = prepStroke(redCaretPath);
const leaderLen = prepStroke(redLeaderPath);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function render(rawP) {
  const p = clamp01(rawP);

  // Stroke progression mapped cleanly across 0 -> 1
  // 0.00 -> 0.14: clean proof, pencil lifts from resting corner
  // 0.14 -> 0.44: red circle sweeps around 4,820
  // 0.40 -> 0.56: slash strikes wrong digits + caret stabs underneath (peak visual mark at 0.50!)
  // 0.54 -> 0.72: leader arcs cleanly into right margin
  // 0.68 -> 0.94: margin correction lands, pencil withdraws, blue-black re-inked figure appears beneath
  const circleProg = smooth(0.14, 0.46, p);
  const slashProg = smooth(0.36, 0.54, p);
  const caretProg = smooth(0.42, 0.6, p);
  const leaderProg = smooth(0.54, 0.72, p);

  redCirclePath.style.strokeDashoffset = `${(circleLen * (1 - circleProg)).toFixed(2)}`;
  redSlashPath.style.strokeDashoffset = `${(slashLen * (1 - slashProg)).toFixed(2)}`;
  redCaretPath.style.strokeDashoffset = `${(caretLen * (1 - caretProg)).toFixed(2)}`;
  redLeaderPath.style.strokeDashoffset = `${(leaderLen * (1 - leaderProg)).toFixed(2)}`;

  // Hide zero-length paths cleanly so round linecaps leave zero stray dots on the clean proof
  redCirclePath.style.opacity = circleProg > 0.005 ? '1' : '0';
  redSlashPath.style.opacity = slashProg > 0.005 ? '1' : '0';
  redCaretPath.style.opacity = caretProg > 0.005 ? '1' : '0';
  redLeaderPath.style.opacity = leaderProg > 0.005 ? '1' : '0';

  // Red marks fade slightly into archival history once the blue-black fix re-inks beneath
  const historyFade = lerp(1, 0.58, smooth(0.76, 1.0, p));
  redMarksGroup.setAttribute('opacity', historyFade.toFixed(3));

  // Wrong figure softens slightly behind the historical slash after correction
  wrongFigure.setAttribute('opacity', lerp(1, 0.52, smooth(0.74, 0.98, p)).toFixed(3));

  // Pencil position follows active stroke tip; angles cleanly down-right during active strokes
  let px = 954;
  let py = 492;
  let prot = -12;

  if (p < 0.14) {
    const t = smooth(0.0, 0.14, p);
    px = lerp(954, 710, t);
    py = lerp(492, 326, t);
    prot = lerp(-12, 24, t);
  } else if (p < 0.46) {
    const pt = redCirclePath.getPointAtLength(circleLen * circleProg);
    px = pt.x;
    py = pt.y;
    prot = 24 + Math.sin(circleProg * Math.PI * 2) * 5;
  } else if (p < 0.6) {
    const pt = redCaretPath.getPointAtLength(caretLen * caretProg);
    px = pt.x;
    py = pt.y;
    prot = 28 - caretProg * 4;
  } else if (p < 0.74) {
    const pt = redLeaderPath.getPointAtLength(leaderLen * leaderProg);
    px = pt.x;
    py = pt.y;
    prot = 22;
  } else {
    const t = smooth(0.74, 0.96, p);
    px = lerp(896, 954, t);
    py = lerp(296, 492, t);
    prot = lerp(22, -12, t);
  }

  pencilRig.setAttribute(
    'transform',
    `translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${prot.toFixed(1)})`
  );

  // Subtle wax flecks peak during active stroking
  const dustAlpha = smooth(0.28, 0.46, p) * (1 - smooth(0.68, 0.88, p));
  waxDust.setAttribute('opacity', (dustAlpha * 0.85).toFixed(3));

  // Right margin correction callout enters after leader arrives
  const fixAlpha = smooth(0.68, 0.9, p);
  const fixShift = (1 - fixAlpha) * 14;
  marginFixGroup.setAttribute('opacity', fixAlpha.toFixed(3));
  marginFixGroup.setAttribute('transform', `translate(${fixShift.toFixed(1)}, 0)`);

  // Corrected figure freshly re-inks directly beneath in deep blue-black
  const reinkAlpha = smooth(0.74, 0.96, p);
  reinkBar.setAttribute('opacity', reinkAlpha.toFixed(3));
  correctedGroup.setAttribute('opacity', reinkAlpha.toFixed(3));
  correctedGroup.setAttribute('transform', `translate(0, ${((1 - reinkAlpha) * 8).toFixed(1)})`);

  // Readout status sync
  const pct = Math.round(p * 100);
  pctBadge.textContent = `${String(pct).padStart(2, '0')}%`;

  if (p < 0.2) {
    statusText.textContent = 'Clean proof';
    statusDot.style.background = '#14223a';
  } else if (p < 0.72) {
    statusText.textContent = 'Red mark · wrong figure';
    statusDot.style.background = '#c42322';
  } else {
    statusText.textContent = 'Re-inked · 4,280';
    statusDot.style.background = '#1e5b43';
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
