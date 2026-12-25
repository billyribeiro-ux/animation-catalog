import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const BALL_WINDOWS = [
  [0.05, 0.16], // 14.1 Dot
  [0.17, 0.29], // 14.2 Four
  [0.30, 0.39], // 14.3 Dot
  [0.40, 0.58], // 14.4 Wicket (centerpiece slash actively drawing at p = 0.50!)
  [0.59, 0.69], // 14.5 Single
  [0.70, 0.80], // 14.6 Four
];
const BOX_WINDOW = [0.81, 0.96];

const paths = new Map();
document.querySelectorAll('.ink-path').forEach((el) => {
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  paths.set(el.dataset.seg, { el, len });
});

function prepStroke(id) {
  const el = document.getElementById(id);
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  return { el, len };
}

const overOuterBox = prepStroke('overOuterBox');
const overInnerBox = prepStroke('overInnerBox');
const summaryBoxStroke = prepStroke('summaryBoxStroke');
const summaryDiagStroke = prepStroke('summaryDiagStroke');
const sparkPath = prepStroke('sparkPath');

const wicketDot = document.getElementById('wicketDot');
const headerScore = document.getElementById('headerScore');
const overStatusLabel = document.getElementById('overStatusLabel');
const footerCallout = document.getElementById('footerCallout');
const stampPill = document.getElementById('stampPill');
const summaryFigure = document.getElementById('summaryFigure');
const sparkRange = document.getElementById('sparkRange');
const nibDot = document.getElementById('nibDot');

const carterStatus = document.getElementById('carterStatus');
const carterScore = document.getElementById('carterScore');
const carterStrike = document.getElementById('carterStrike');
const bellamyScore = document.getElementById('bellamyScore');
const rouseStatus = document.getElementById('rouseStatus');
const rouseScore = document.getElementById('rouseScore');

const bowO = document.getElementById('bowO');
const bowR = document.getElementById('bowR');
const bowW = document.getElementById('bowW');

const noteEls = Array.from(document.querySelectorAll('.ball-note'));
const tallyRows = Array.from(document.querySelectorAll('.tally-row'));
const ledgerSheet = document.querySelector('.ledger-sheet');

function segProgress(p, a, b) {
  return gsap.utils.clamp(0, 1, (p - a) / (b - a));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function setStroke(seg, t) {
  const clamped = gsap.utils.clamp(0, 1, t);
  seg.el.style.strokeDashoffset = `${(seg.len * (1 - clamped)).toFixed(2)}`;
  seg.el.style.opacity = clamped > 0.01 ? '1' : '0';
}

function render(p) {
  // Ball 1 (14.1 Dot)
  const b1 = segProgress(p, BALL_WINDOWS[0][0], BALL_WINDOWS[0][1]);
  setStroke(paths.get('b1-dot'), easeOutCubic(segProgress(b1, 0, 0.7)));
  setStroke(paths.get('b1-ring'), easeOutCubic(segProgress(b1, 0.55, 1)));

  // Ball 2 (14.2 Four)
  const b2 = segProgress(p, BALL_WINDOWS[1][0], BALL_WINDOWS[1][1]);
  setStroke(paths.get('b2-a'), easeOutCubic(segProgress(b2, 0, 0.5)));
  setStroke(paths.get('b2-b'), easeOutCubic(segProgress(b2, 0.42, 0.78)));
  setStroke(paths.get('b2-u'), easeOutCubic(segProgress(b2, 0.72, 1)));

  // Ball 3 (14.3 Dot)
  const b3 = segProgress(p, BALL_WINDOWS[2][0], BALL_WINDOWS[2][1]);
  setStroke(paths.get('b3-dot'), easeOutCubic(segProgress(b3, 0, 0.7)));
  setStroke(paths.get('b3-ring'), easeOutCubic(segProgress(b3, 0.55, 1)));

  // Ball 4 (14.4 Wicket — W then bold diagonal slash crossing cell right around p=0.50!)
  const b4 = segProgress(p, BALL_WINDOWS[3][0], BALL_WINDOWS[3][1]);
  const b4w = easeOutCubic(segProgress(b4, 0, 0.44));
  const b4slash = easeOutCubic(segProgress(b4, 0.34, 1));
  setStroke(paths.get('b4-w'), b4w);
  setStroke(paths.get('b4-slash'), b4slash);

  // Track live ink nib dot on the active crimson slash when mid-wicket
  if (b4 > 0.34 && b4 < 0.99) {
    const slashSeg = paths.get('b4-slash');
    const pt = slashSeg.el.getPointAtLength(slashSeg.len * b4slash);
    const svg = slashSeg.el.ownerSVGElement;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const sheetRect = ledgerSheet.getBoundingClientRect();
      const sx = ctm.a * pt.x + ctm.c * pt.y + ctm.e - sheetRect.left;
      const sy = ctm.b * pt.x + ctm.d * pt.y + ctm.f - sheetRect.top;
      nibDot.style.left = `${sx.toFixed(1)}px`;
      nibDot.style.top = `${sy.toFixed(1)}px`;
      nibDot.style.opacity = '1';
    }
  } else {
    nibDot.style.opacity = '0';
  }

  // Ball 5 (14.5 Single)
  const b5 = segProgress(p, BALL_WINDOWS[4][0], BALL_WINDOWS[4][1]);
  setStroke(paths.get('b5-a'), easeOutCubic(segProgress(b5, 0, 0.65)));
  setStroke(paths.get('b5-b'), easeOutCubic(segProgress(b5, 0.55, 1)));

  // Ball 6 (14.6 Four)
  const b6 = segProgress(p, BALL_WINDOWS[5][0], BALL_WINDOWS[5][1]);
  setStroke(paths.get('b6-a'), easeOutCubic(segProgress(b6, 0, 0.5)));
  setStroke(paths.get('b6-b'), easeOutCubic(segProgress(b6, 0.42, 0.78)));
  setStroke(paths.get('b6-u'), easeOutCubic(segProgress(b6, 0.72, 1)));

  const ballProgress = [b1, b2, b3, b4, b5, b6];
  let ballsBowled = 0;

  for (let i = 0; i < 6; i++) {
    const bp = ballProgress[i];
    if (bp > 0.15) ballsBowled = i + 1;
    noteEls[i].style.opacity = easeOutCubic(segProgress(bp, 0.45, 0.95)).toFixed(3);

    const tRow = tallyRows[i];
    const tAlpha = easeOutCubic(segProgress(bp, 0.35, 0.85)).toFixed(3);
    tRow.querySelector('.tally-event').style.opacity = tAlpha;
    tRow.querySelector('.tally-cum').style.opacity = tAlpha;
  }

  // Sparkline & wicket dot
  const sparkT = segProgress(p, 0.05, 0.80);
  setStroke(sparkPath, sparkT);
  wicketDot.setAttribute('opacity', b4 > 0.48 ? '1' : '0');

  // Enclosing hand-inked over box & summary seal
  const boxT = easeOutCubic(segProgress(p, BOX_WINDOW[0], BOX_WINDOW[1]));
  const innerT = easeOutCubic(segProgress(p, BOX_WINDOW[0] + 0.04, BOX_WINDOW[1]));
  setStroke(overOuterBox, boxT);
  setStroke(overInnerBox, innerT);
  setStroke(summaryBoxStroke, boxT);
  setStroke(summaryDiagStroke, innerT);
  summaryFigure.style.opacity = easeOutCubic(segProgress(p, 0.80, 0.92)).toFixed(3);

  // Live totals & batter register state
  let runs = 0;
  let wkts = 0;
  let carter = 34;
  let bellamy = 26;
  let rouse = -1;

  if (b2 > 0.5) {
    runs += 4;
    carter = 38;
  }
  if (b4 > 0.48) {
    wkts = 1;
  }
  if (b5 > 0.5) {
    runs += 1;
    rouse = 1;
  }
  if (b6 > 0.5) {
    runs += 4;
    bellamy = 30;
  }

  const totalScore = 112 + runs;
  const totalWkts = 2 + wkts;
  headerScore.textContent = `${totalScore} / ${totalWkts}`;
  sparkRange.textContent = `112 → ${totalScore}`;

  // Bowler figures
  const overBalls = Math.min(6, ballsBowled);
  bowO.textContent = overBalls === 6 ? '14.0' : `13.${overBalls}`;
  bowR.textContent = String(32 + runs);
  bowW.textContent = String(1 + wkts);

  // Batter rows
  carterScore.textContent = String(carter);
  bellamyScore.textContent = `${bellamy}*`;
  if (b4 > 0.45) {
    carterStatus.textContent = 'c. Davies b. Ashford';
    carterStatus.classList.add('is-out');
    carterStrike.style.transform = `scaleX(${easeOutCubic(segProgress(b4, 0.45, 0.95)).toFixed(3)})`;
    if (rouse < 0) {
      rouseStatus.textContent = 'new batter · at crease';
      rouseScore.textContent = '0*';
    } else {
      rouseStatus.textContent = 'not out · at crease';
      rouseScore.textContent = `${rouse}*`;
    }
  } else {
    carterStatus.textContent = 'not out · at crease';
    carterStatus.classList.remove('is-out');
    carterStrike.style.transform = 'scaleX(0)';
    rouseStatus.textContent = 'to bat';
    rouseScore.textContent = '—';
  }

  // Footer callouts & final stamp
  if (p < 0.06) {
    overStatusLabel.textContent = 'Awaiting First Ball';
    footerCallout.textContent = 'Ball 0 of 6 · Blank Ledger Sheet';
    stampPill.style.opacity = '0';
  } else if (boxT < 0.05) {
    overStatusLabel.textContent = b4 > 0.25 && b4 < 0.98 ? 'Wicket! Carter Dismissed' : `In Play · Ball 14.${ballsBowled}`;
    footerCallout.textContent = `Ball ${ballsBowled} of 6 · ${runs} Run${runs === 1 ? '' : 's'} · ${wkts} Wkt`;
    stampPill.style.opacity = b4 > 0.45 && b5 < 0.1 ? '1' : '0';
    if (b4 > 0.45 && b5 < 0.1) {
      stampPill.textContent = 'Wicket · 116 / 3';
      stampPill.classList.add('is-wicket');
    } else {
      stampPill.classList.remove('is-wicket');
    }
  } else {
    overStatusLabel.textContent = 'Over Boxed & Sealed';
    footerCallout.textContent = `End of Over 14 · Total ${totalScore} / ${totalWkts}`;
    stampPill.classList.remove('is-wicket');
    stampPill.textContent = `Over Complete · ${runs} Runs · ${wkts} Wkt`;
    stampPill.style.opacity = easeOutCubic(segProgress(boxT, 0.35, 1)).toFixed(3);
  }
}

function init() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(1);
    return;
  }

  render(0);

  const proxy = { progress: 0 };
  gsap.to(proxy, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.progress),
  });

  window.addEventListener('resize', () => render(proxy.progress));
}

init();
