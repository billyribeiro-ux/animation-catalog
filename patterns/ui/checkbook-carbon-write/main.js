import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const LAG = 0.14; // Beat lag for the carbon copy beneath

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

// Build crisp interlocking serrated edges for the stub (right edge x=176) and cheque (left edge x=176)
const stubPaper = document.getElementById('stubPaper');
const chequePaper = document.getElementById('chequePaper');
const perfHoles = document.getElementById('perfHoles');
const tornChads = document.getElementById('tornChads');

const teeth = [];
const yStart = 2;
const yEnd = 234;
const step = 11.6;
for (let i = 0; yStart + i * step < yEnd - 0.1; i++) {
  const y0 = yStart + i * step;
  const yMid = Math.min(yEnd, y0 + step * 0.5);
  const jitter = ((i * 37) % 7) * 0.45 - 1.3;
  teeth.push({ yMid, xOff: (i % 2 === 0 ? 3.2 : -2.6) + jitter * 0.4 });
  if (i > 0 && i < 19) {
    perfHoles.appendChild(
      el('circle', {
        cx: 176,
        cy: y0.toFixed(1),
        r: 1.55,
        fill: '#232c28',
        opacity: '0.52',
      })
    );
  }
}

function buildSerratedPaths() {
  let stubD = `M2,2 L176,2`;
  let chqD = `M902,2 L176,2`;
  for (const t of teeth) {
    stubD += ` L${(176 + t.xOff).toFixed(1)},${t.yMid.toFixed(1)}`;
    chqD += ` L${(176 + t.xOff).toFixed(1)},${t.yMid.toFixed(1)}`;
  }
  stubD += ` L176,234 L2,234 Z`;
  chqD += ` L176,234 L902,234 Z`;
  stubPaper.setAttribute('d', stubD);
  chequePaper.setAttribute('d', chqD);
}
buildSerratedPaths();

// Small torn paper fiber chads around the tear seam
for (let i = 0; i < 16; i++) {
  const cy = 14 + i * 13.5 + ((i * 19) % 7);
  const cx = 171 + ((i * 23) % 14) - 4;
  const rot = (i * 47) % 180;
  tornChads.appendChild(
    el('rect', {
      x: cx.toFixed(1),
      y: cy.toFixed(1),
      width: (2.2 + (i % 3) * 1.1).toFixed(1),
      height: (1.1 + (i % 2) * 0.7).toFixed(1),
      rx: '0.3',
      fill: '#f0e7d1',
      opacity: '0.88',
      transform: `rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})`,
    })
  );
}

// Expressive cursive-style SVG stroke paths for "Meridian Architects" (inside cheque local coords)
const PAYEE_STROKES = [
  // M
  'M84,108 L90,82 L100,104 L112,80 L114,108',
  // e r i d i a n
  'M120,99 Q132,96 131,91 Q124,87 120,96 Q119,108 133,104',
  'M138,107 L142,91 Q147,89 152,93',
  'M158,107 L160,92',
  'M161,85 L162,84',
  'M184,96 Q172,88 168,98 Q167,108 181,105 M186,79 L181,108',
  'M194,107 L197,92',
  'M198,85 L199,84',
  'M221,95 Q209,88 205,98 Q205,108 218,104 L222,92 L223,107',
  'M230,107 L233,92 Q241,89 243,96 L243,107',
  // A r c h i t e c t s
  'M270,109 L285,78 L294,109 M276,97 L292,96',
  'M302,107 L305,92 Q311,89 316,93',
  'M334,93 Q323,88 320,99 Q320,108 334,104',
  'M342,78 L340,108 M341,97 Q350,89 354,96 L354,108',
  'M363,107 L365,92',
  'M366,85 L367,84',
  'M378,80 L376,105 Q376,110 385,106 M370,91 L385,90',
  'M390,99 Q401,96 400,91 Q393,87 389,96 Q389,108 402,104',
  'M422,93 Q411,88 408,99 Q408,108 422,104',
  'M432,80 L430,105 Q430,110 439,106 M424,91 L439,90',
  'M456,92 Q446,89 445,94 Q445,99 455,100 Q459,105 447,107',
];

// Flowing fountain signature "E. Vance"
const SIG_STROKES = [
  'M404,191 Q418,175 402,174 Q388,174 394,186 Q401,196 418,191',
  'M424,191 L426,190',
  'M437,174 L445,193 L466,170',
  'M464,190 Q473,180 479,189 Q482,192 488,184 Q493,192 499,184 Q508,183 514,191 Q528,184 548,189 Q580,183 614,188',
];

function createStrokeCollection(parent, strokes, width = 2.05) {
  return strokes.map((d) => {
    const p = el('path', {
      d,
      'stroke-width': width,
    });
    parent.appendChild(p);
    const len = Math.max(1, p.getTotalLength());
    p.style.strokeDasharray = `${len} ${len}`;
    p.style.strokeDashoffset = `${len}`;
    return { el: p, len };
  });
}

const origPayee = createStrokeCollection(document.getElementById('origPayeePaths'), PAYEE_STROKES, 2.25);
const carbPayee = createStrokeCollection(document.getElementById('carbonPayeePaths'), PAYEE_STROKES, 2.0);
const origSig = createStrokeCollection(document.getElementById('origSigPaths'), SIG_STROKES, 2.0);
const carbSig = createStrokeCollection(document.getElementById('carbonSigPaths'), SIG_STROKES, 1.85);

function createCharStamps(parent, text, xStart, y, dx, attrs = {}) {
  return [...text].map((ch, idx) => {
    const t = el('text', {
      x: (xStart + idx * dx).toFixed(1),
      y: String(y),
      opacity: '0',
      ...attrs,
    });
    t.textContent = ch;
    t.style.transformBox = 'fill-box';
    t.style.transformOrigin = 'center bottom';
    parent.appendChild(t);
    return t;
  });
}

const origDate = createCharStamps(document.getElementById('origDateDigits'), 'Dec 24, 2026', 524, 68, 12.2);
const carbDate = createCharStamps(document.getElementById('carbonDateDigits'), 'Dec 24, 2026', 524, 68, 12.2);

const origAmt = createCharStamps(document.getElementById('origAmountDigits'), '4,850.00', 546, 111, 16.5);
const carbAmt = createCharStamps(document.getElementById('carbonAmountDigits'), '4,850.00', 546, 111, 16.5);

const WORDS_TEXT = 'Four thousand eight hundred fifty & 00/100';
const origWords = createCharStamps(document.getElementById('origWordsGroup'), WORDS_TEXT, 22, 148, 14.3);
const carbWords = createCharStamps(document.getElementById('carbonWordsGroup'), WORDS_TEXT, 22, 148, 14.3);

const MEMO_TEXT = 'Phase II Steelwork';
const origMemo = createCharStamps(document.getElementById('origMemoGroup'), MEMO_TEXT, 64, 193, 11.4);
const carbMemo = createCharStamps(document.getElementById('carbonMemoGroup'), MEMO_TEXT, 64, 193, 11.4);

const oStub = {
  date: document.getElementById('oStubDate'),
  to: document.getElementById('oStubTo'),
  forLine: document.getElementById('oStubFor'),
  amt: document.getElementById('oStubAmt'),
  bal: document.getElementById('oStubBal'),
};
const cStub = {
  date: document.getElementById('cStubDate'),
  to: document.getElementById('cStubTo'),
  forLine: document.getElementById('cStubFor'),
  amt: document.getElementById('cStubAmt'),
  bal: document.getElementById('cStubBal'),
};

const fountainPen = document.getElementById('fountainPen');
const nibInkDot = document.getElementById('nibInkDot');
const carbonSpot = document.getElementById('carbonPressureSpot');
const chequeGroup = document.getElementById('chequeGroup');
const stubGroup = document.getElementById('stubGroup');
const tearGapBack = document.getElementById('tearGapBack');
const perfLine = document.getElementById('perfLine');
const retainedStamp = document.getElementById('retainedStamp');
const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('statusDot');
const progressFill = document.getElementById('progressFill');
const marks = [
  document.getElementById('mark0'),
  document.getElementById('mark1'),
  document.getElementById('mark2'),
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const range = (v, a, b) => clamp01((v - a) / (b - a));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function updateStrokeSet(set, t) {
  const totalLen = set.reduce((sum, s) => sum + s.len, 0);
  let target = totalLen * clamp01(t);
  let activeTip = null;
  for (const s of set) {
    if (target >= s.len) {
      s.el.style.strokeDashoffset = '0';
      target -= s.len;
    } else if (target > 0) {
      s.el.style.strokeDashoffset = `${(s.len - target).toFixed(2)}`;
      const pt = s.el.getPointAtLength(target);
      activeTip = { x: pt.x, y: pt.y };
      target = 0;
    } else {
      s.el.style.strokeDashoffset = `${s.len}`;
    }
  }
  return activeTip;
}

function updateStampSet(set, t, popScale = true) {
  const n = set.length;
  let lastIdx = -1;
  for (let i = 0; i < n; i++) {
    const lt = clamp01(t * n - i * 0.85);
    const node = set[i];
    node.setAttribute('opacity', lt > 0 ? Math.min(1, lt * 1.35).toFixed(3) : '0');
    if (popScale && lt > 0 && lt < 1) {
      const s = 1 + (1 - easeOutBack(lt)) * 0.28;
      node.style.transform = `scale(${s.toFixed(3)})`;
    } else {
      node.style.transform = '';
    }
    if (lt > 0) lastIdx = i;
  }
  return lastIdx;
}

function render(rawP) {
  const p = clamp01(rawP);
  const cp = clamp01(p - LAG); // carbon copy mirrors a beat behind!

  // Phase timings:
  // Date:   0.04 .. 0.14
  // Payee:  0.12 .. 0.44
  // Amount: 0.34 .. 0.56  (so at p=0.50: payee done/finishing, amount mid-stamp, carbon mid-payee ghost!)
  // Words:  0.50 .. 0.66
  // Memo:   0.60 .. 0.70
  // Sig:    0.66 .. 0.76
  // Tear:   0.76 .. 0.98

  // Original ink
  updateStampSet(origDate, range(p, 0.04, 0.14), false);
  const payeeTip = updateStrokeSet(origPayee, range(p, 0.12, 0.44));
  const amtIdx = updateStampSet(origAmt, range(p, 0.34, 0.56), true);
  const wordsIdx = updateStampSet(origWords, range(p, 0.50, 0.66), false);
  const memoIdx = updateStampSet(origMemo, range(p, 0.60, 0.70), false);
  const sigTip = updateStrokeSet(origSig, range(p, 0.66, 0.76));

  // Carbon copy ink (a beat behind!)
  updateStampSet(carbDate, range(cp, 0.04, 0.14), false);
  const cPayeeTip = updateStrokeSet(carbPayee, range(cp, 0.12, 0.44));
  updateStampSet(carbAmt, range(cp, 0.34, 0.56), false);
  updateStampSet(carbWords, range(cp, 0.50, 0.66), false);
  updateStampSet(carbMemo, range(cp, 0.60, 0.70), false);
  const cSigTip = updateStrokeSet(carbSig, range(cp, 0.66, 0.76));

  // Stub records
  oStub.date.setAttribute('opacity', range(p, 0.10, 0.18).toFixed(2));
  oStub.to.setAttribute('opacity', range(p, 0.28, 0.42).toFixed(2));
  oStub.amt.setAttribute('opacity', range(p, 0.42, 0.54).toFixed(2));
  oStub.forLine.setAttribute('opacity', range(p, 0.62, 0.72).toFixed(2));
  oStub.bal.setAttribute('opacity', range(p, 0.70, 0.80).toFixed(2));

  cStub.date.setAttribute('opacity', range(cp, 0.10, 0.18).toFixed(2));
  cStub.to.setAttribute('opacity', range(cp, 0.28, 0.42).toFixed(2));
  cStub.amt.setAttribute('opacity', range(cp, 0.42, 0.54).toFixed(2));
  cStub.forLine.setAttribute('opacity', range(cp, 0.62, 0.72).toFixed(2));
  cStub.bal.setAttribute('opacity', range(cp, 0.70, 0.80).toFixed(2));

  // Fountain pen position tracking (coords in folio SVG space: origin = (66 + 182, 30) = (248, 30))
  const ox = 248;
  const oy = 30;
  let penX = 112;
  let penY = 122;
  let penRot = -30;
  let writing = false;

  if (p < 0.04) {
    // Poised resting cleanly above the blank payee line inside the cheque folio (clear of HUD)
    penX = 278 + p * 80;
    penY = 104 + p * 12;
    penRot = -8;
  } else if (p < 0.14) {
    const t = range(p, 0.04, 0.14);
    penX = ox + 524 + t * 145;
    penY = oy + 68 + Math.sin(t * 28) * 3;
    penRot = -28;
    writing = true;
  } else if (p < 0.44 && payeeTip) {
    penX = ox + payeeTip.x;
    penY = oy + payeeTip.y;
    penRot = -34 + Math.sin(p * 70) * 3;
    writing = true;
  } else if (p < 0.56) {
    const t = range(p, 0.44, 0.56);
    const idx = Math.max(0, amtIdx);
    penX = ox + 548 + idx * 16.5 + t * 6;
    penY = oy + 109 + Math.sin(t * 24) * 3;
    penRot = -30;
    writing = true;
  } else if (p < 0.66) {
    const idx = Math.max(0, wordsIdx);
    penX = ox + 22 + idx * 14.3;
    penY = oy + 148 + Math.sin(p * 85) * 2.5;
    penRot = -33;
    writing = true;
  } else if (p < 0.70) {
    const idx = Math.max(0, memoIdx);
    penX = ox + 64 + idx * 11.4;
    penY = oy + 188;
    penRot = -31;
    writing = true;
  } else if (p < 0.76 && sigTip) {
    penX = ox + sigTip.x;
    penY = oy + sigTip.y;
    penRot = -35;
    writing = true;
  } else {
    // Parked neatly along the right side of the center brass binding gutter
    const t = easeOutCubic(range(p, 0.76, 0.90));
    penX = 840 + (756 - 840) * t;
    penY = 216 + (286 - 216) * t;
    penRot = -35 + 35 * t;
  }

  fountainPen.setAttribute('transform', `translate(${penX.toFixed(1)}, ${penY.toFixed(1)}) rotate(${penRot.toFixed(1)})`);
  nibInkDot.setAttribute('opacity', writing ? '0.95' : '0.35');

  // Carbon pressure spot tracks the lagged carbon stroke tip
  const cTip = cPayeeTip || cSigTip;
  if (cTip && p > 0.24 && p < 0.84) {
    carbonSpot.setAttribute('cx', (183 + cTip.x).toFixed(1));
    carbonSpot.setAttribute('cy', (5 + cTip.y).toFixed(1));
    carbonSpot.setAttribute('opacity', '0.88');
  } else {
    carbonSpot.setAttribute('opacity', '0');
  }

  // TEAR-OFF CHOREOGRAPHY (0.76 .. 0.98)
  const tear = easeOutCubic(range(p, 0.76, 0.98));
  const chequeDx = tear * 46;
  const chequeDy = tear * -14;
  const chequeRot = tear * 2.1;
  const stubDx = tear * -34;
  const stubDy = tear * 4;
  const stubRot = tear * -2.9;

  chequeGroup.setAttribute(
    'transform',
    `translate(${chequeDx.toFixed(1)}, ${chequeDy.toFixed(1)}) rotate(${chequeRot.toFixed(2)} 540 118)`
  );
  stubGroup.setAttribute(
    'transform',
    `translate(${stubDx.toFixed(1)}, ${stubDy.toFixed(1)}) rotate(${stubRot.toFixed(2)} 88 118)`
  );

  tearGapBack.setAttribute('opacity', (tear * 0.85).toFixed(2));
  perfLine.setAttribute('opacity', (0.88 * (1 - tear)).toFixed(2));
  perfHoles.setAttribute('opacity', (1 - tear * 0.82).toFixed(2));
  tornChads.setAttribute('opacity', range(p, 0.80, 0.96).toFixed(2));

  // Retained copy stamp slams on carbon copy after tear
  const stampT = range(p, 0.86, 0.96);
  retainedStamp.setAttribute('opacity', stampT > 0 ? Math.min(1, stampT * 1.25).toFixed(2) : '0');
  if (stampT > 0 && stampT < 1) {
    const s = 1 + (1 - easeOutBack(stampT)) * 0.35;
    retainedStamp.setAttribute('transform', `translate(548, 60) rotate(-7) scale(${s.toFixed(3)})`);
  } else {
    retainedStamp.setAttribute('transform', 'translate(548, 60) rotate(-7)');
  }

  // UI HUD updates
  const pct = Math.round(p * 100);
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.08) {
    statusText.textContent = `BLANK LEAF · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#c8a25a';
    marks[0].classList.add('active');
    marks[1].classList.remove('active');
    marks[2].classList.remove('active');
  } else if (p < 0.76) {
    statusText.textContent = `TRANSFER · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#5b8af0';
    marks[0].classList.remove('active');
    marks[1].classList.add('active');
    marks[2].classList.remove('active');
  } else {
    statusText.textContent = `STUB DETACHED · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#e06c58';
    marks[0].classList.remove('active');
    marks[1].classList.remove('active');
    marks[2].classList.add('active');
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  render(0.5);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
