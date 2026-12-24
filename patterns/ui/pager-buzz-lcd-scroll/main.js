import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

// Segment order: a(top), b(top-right), c(bot-right), d(bot), e(bot-left), f(top-left), g(mid)
const DIGIT_MAP = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
};

function segPoints(name) {
  switch (name) {
    case 'a': return '4,0 24,0 20,4.5 8,4.5';
    case 'b': return '24.5,1 28,4.5 28,22.5 24,25.5 20.5,22 20.5,5';
    case 'c': return '24,27 28,30 28,48.5 24.5,52 20.5,47.5 20.5,30.5';
    case 'd': return '4,53 8,48.5 20,48.5 24,53';
    case 'e': return '3.5,52 0,48.5 0,30 4,27 7.5,30.5 7.5,47.5';
    case 'f': return '3.5,1 7.5,5 7.5,22 4,25.5 0,22.5 0,4.5';
    default:  return '4.5,26.2 8.2,23.2 19.8,23.2 23.5,26.2 19.8,29.2 8.2,29.2';
  }
}

const SEG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const MESSAGE = '555-0197';
const segDisplay = document.getElementById('segDisplay');

// Build authentic 7-segment SVG glyphs
const digitNodes = [];
const allSegs = [];
let cursorX = 212;
for (let i = 0; i < MESSAGE.length; i++) {
  const ch = MESSAGE[i];
  const g = document.createElementNS(SVG_NS, 'g');
  const scale = ch === '-' ? 0.72 : 1;
  const yOff = ch === '-' ? 243 : 237;
  g.setAttribute('transform', `translate(${cursorX}, ${yOff}) scale(${scale}, 1)`);

  const mask = DIGIT_MAP[ch] || DIGIT_MAP['-'];
  const segEls = [];
  SEG_NAMES.forEach((name, sIdx) => {
    const poly = document.createElementNS(SVG_NS, 'polygon');
    poly.setAttribute('points', segPoints(name));
    poly.setAttribute('fill', '#111b10');
    poly.setAttribute('opacity', mask[sIdx] ? '0.12' : '0.06');
    g.appendChild(poly);
    segEls.push({ el: poly, target: mask[sIdx] });
    if (mask[sIdx]) allSegs.push({ el: poly, digitIdx: i, segIdx: sIdx });
  });

  segDisplay.appendChild(g);
  digitNodes.push({ ch, g, segEls });
  cursorX += ch === '-' ? 24 : 34;
}

const pagerRig = document.getElementById('pagerRig');
const beltGroup = document.getElementById('beltGroup');
const buzzLeft = document.getElementById('buzzLeft');
const buzzRight = document.getElementById('buzzRight');
const ledBloom = document.getElementById('ledBloom');
const ledCore = document.getElementById('ledCore');
const spillGlow = document.getElementById('spillGlow');
const lcdStopTop = document.getElementById('lcdStopTop');
const lcdStopBot = document.getElementById('lcdStopBot');
const lcdSubLine = document.getElementById('lcdSubLine');
const lcdMsgFlag = document.getElementById('lcdMsgFlag');
const ribbonGroup = document.getElementById('ribbonGroup');
const ribbonTrack = document.getElementById('ribbonTrack');
const ribbonWire = document.getElementById('ribbonWire');
const scrollTextMain = document.getElementById('scrollTextMain');
const scrollTextSub = document.getElementById('scrollTextSub');
const phaseLabel = document.getElementById('phaseLabel');
const stageCopy = document.getElementById('stageCopy');
const metaLine = document.getElementById('metaLine');
const stepEls = [...document.querySelectorAll('.step')];

const COPY = [
  {
    label: '01 / BUZZ ALERT',
    text: 'Belt unit snaps awake on 929 MHz: the emerald beacon fires and the piezo motor buzzes the matte shell.',
    meta: 'CH 04 · 929.6125 MHz · BEEP + VIBE',
  },
  {
    label: '02 / SEGMENT DECODE',
    text: 'Olive backlight hits full brightness as each seven-segment bar resolves the incoming callback number.',
    meta: 'DECODING 555-0197 · 1200 BPS POCSAG',
  },
  {
    label: '03 / CURVE SCROLL',
    text: 'The message clears the LCD bezel along a curved phosphor path while the shell settles back to standby.',
    meta: 'MSG LOGGED · BUFFER SHIFTED OUT',
  },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function smooth(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

function mixHex(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16);
  const b = parseInt(h2.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

const SEG_COUNT = allSegs.length;

function render(progress) {
  const p = clamp(progress);

  // Stage 0 -> 1 (buzz strong), Stage 1 -> 2 (backlight + segment decode), Stage 2 -> 3 (curve scroll out)
  const decodeIn = smooth(p / 0.56);
  const scrollOut = smooth((p - 0.58) / 0.42);
  const buzzStrength = p < 0.48 ? 1 - 0.25 * (p / 0.48) : Math.max(0, 0.75 * (1 - (p - 0.48) / 0.36));

  // Pager micro-buzz shake + subtle posture pivot in stage 3
  const shakeX = Math.sin(p * Math.PI * 14) * 5.2 * buzzStrength;
  const shakeY = Math.cos(p * Math.PI * 18) * 2.1 * buzzStrength;
  const rot = lerp(-3.5, 0, decodeIn) + lerp(0, -10.5, scrollOut) + Math.sin(p * Math.PI * 12) * 1.4 * buzzStrength;
  const shiftX = lerp(0, -48, scrollOut);
  const shiftY = lerp(0, 26, scrollOut);
  const scale = lerp(0.96, 1.03, decodeIn) - scrollOut * 0.1;

  pagerRig.setAttribute(
    'transform',
    `translate(${346 + shiftX + shakeX} ${285 + shiftY + shakeY}) rotate(${rot}) scale(${scale}) translate(-346 -285)`
  );
  beltGroup.setAttribute('transform', `translate(${-scrollOut * 30} ${scrollOut * 14}) scale(${1 - scrollOut * 0.05})`);
  beltGroup.setAttribute('opacity', String(lerp(0.92, 0.38, scrollOut)));

  // Buzz arcs
  const arcScale = 1 + (1 - buzzStrength) * 0.12 + Math.sin(p * 10) * 0.03;
  buzzLeft.setAttribute('opacity', String(clamp(buzzStrength * 1.05)));
  buzzRight.setAttribute('opacity', String(clamp(buzzStrength * 1.05)));
  buzzLeft.setAttribute('transform', `translate(${-8 * (1 - buzzStrength)} 0) translate(118 280) scale(${arcScale}) translate(-118 -280)`);
  buzzRight.setAttribute('transform', `translate(${8 * (1 - buzzStrength)} 0) translate(574 280) scale(${arcScale}) translate(-574 -280)`);

  // Green LED intensity & ambient spill
  const ledPulse = 0.72 + 0.28 * Math.cos(p * Math.PI * 4);
  const ledPower = lerp(1, 0.34, scrollOut) * (0.68 + 0.32 * ledPulse);
  ledBloom.setAttribute('opacity', String(clamp(ledPower)));
  ledBloom.setAttribute('r', String(lerp(42, 78, ledPower)));
  ledCore.setAttribute('fill', mixHex('#146a34', '#4fff8e', clamp(ledPower * 1.1)));
  spillGlow.setAttribute('opacity', String(lerp(0.95, 0.36, scrollOut)));

  // Backlight shifts from dim olive to luminous 1997 green-sage
  const bgGlow = smooth((p - 0.06) / 0.36) * (1 - 0.35 * scrollOut);
  lcdStopTop.setAttribute('stop-color', mixHex('#56664f', '#b2d38a', bgGlow));
  lcdStopBot.setAttribute('stop-color', mixHex('#43523d', '#8fb46c', bgGlow));

  // Segment-by-segment reveal: at p=0 almost dark (only first digit faint), at p=0.5 ~75% crisp, at p=1 scrolled off left
  const revealedCount = lerp(2.2, SEG_COUNT + 4, smooth(p / 0.56));
  allSegs.forEach((seg, idx) => {
    const local = clamp(revealedCount - idx);
    seg.el.setAttribute('opacity', String(lerp(0.11, 0.96, local)));
  });

  // Shift digits left out of the LCD viewport during stage 3
  segDisplay.setAttribute('transform', `translate(${-scrollOut * 248}, 0)`);
  segDisplay.setAttribute('opacity', String(1 - scrollOut * 0.65));

  if (p < 0.32) {
    lcdSubLine.textContent = 'INCOMING · VIBRATE ON';
    lcdMsgFlag.textContent = 'MSG 1';
  } else if (p < 0.68) {
    lcdSubLine.textContent = 'DECODING · LINE 2 URGENT';
    lcdMsgFlag.textContent = 'NEW !';
  } else {
    lcdSubLine.textContent = 'SCROLLING → ARCHIVE';
    lcdMsgFlag.textContent = 'READ';
  }

  // Curved message ribbon emerges unmistakably in stage 3
  const ribbonAlpha = smooth((p - 0.52) / 0.24);
  ribbonGroup.setAttribute('opacity', String(ribbonAlpha));
  const offsetMain = lerp(32, 10, scrollOut);
  const offsetSub = lerp(38, 16, scrollOut);
  scrollTextMain.setAttribute('startOffset', `${offsetMain}%`);
  scrollTextSub.setAttribute('startOffset', `${offsetSub}%`);
  ribbonTrack.setAttribute('opacity', String(0.22 * ribbonAlpha));
  ribbonWire.setAttribute('opacity', String(0.72 * ribbonAlpha));

  // Active editorial copy step
  const idx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
  phaseLabel.textContent = COPY[idx].label;
  stageCopy.textContent = COPY[idx].text;
  metaLine.textContent = COPY[idx].meta;
  stepEls.forEach((el, s) => el.classList.toggle('active', s === idx));
}

const proxy = { t: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.52);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
