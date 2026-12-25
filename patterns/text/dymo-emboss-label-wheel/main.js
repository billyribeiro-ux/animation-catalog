import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

// Knobs
const SCRUB = 0.6;
const WORD = 'OPTICS-04';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-·';
const CELL_W = 60;
const TAPE_PAD_X = 31;
const TAPE_FULL_W = WORD.length * CELL_W + TAPE_PAD_X * 2; // 602px
const ANGLE_STEP = 360 / ALPHABET.length;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

const wheelEl = document.getElementById('click-wheel');
const scallopsEl = document.getElementById('wheel-scallops');
const charsEl = document.getElementById('wheel-chars');
const spokesEl = document.getElementById('wheel-spokes');
const glyphsEl = document.getElementById('tape-glyphs');
const pitchGuidesEl = document.getElementById('pitch-guides');
const tapeClipRect = document.getElementById('tape-clip-rect');
const tapeAssembly = document.getElementById('tape-assembly');
const tapeTailNotch = document.getElementById('tape-tail-notch');
const tapeSheen = document.getElementById('tape-sheen');
const embosserGroup = document.getElementById('embosser-group');
const hammerArm = document.getElementById('hammer-arm');
const strikeRing = document.getElementById('strike-ring');
const crateGroup = document.getElementById('crate-group');
const crateContactShadow = document.getElementById('crate-contact-shadow');
const appliedSeal = document.getElementById('applied-seal');
const benchMarks = document.getElementById('bench-marks');

const hudChar = document.getElementById('hud-char');
const hudStep = document.getElementById('hud-step');
const hudLen = document.getElementById('hud-len');
const hudPhase = document.getElementById('hud-phase');
const phaseCaption = document.getElementById('phase-caption');
const progressFill = document.getElementById('progress-fill');

// Build outer scalloped grip notches on click wheel
for (let i = 0; i < 48; i++) {
  const a = (i / 48) * Math.PI * 2;
  const r = 166;
  el('circle', {
    cx: (Math.cos(a) * r).toFixed(1),
    cy: (Math.sin(a) * r).toFixed(1),
    r: i % 4 === 0 ? 5.2 : 3.6,
    fill: '#110f0d',
  }, scallopsEl);
}

// Build inner radial machining spokes
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  el('line', {
    x1: (Math.cos(a) * 48).toFixed(1),
    y1: (Math.sin(a) * 48).toFixed(1),
    x2: (Math.cos(a) * 86).toFixed(1),
    y2: (Math.sin(a) * 86).toFixed(1),
  }, spokesEl);
}

// Build stamped alphabet track around the rotary wheel
const wheelLabels = [];
for (let i = 0; i < ALPHABET.length; i++) {
  const deg = i * ANGLE_STEP;
  const g = el('g', { transform: `rotate(${deg.toFixed(2)}) translate(127, 0) rotate(90)` }, charsEl);
  const t = el('text', {
    x: 0,
    y: 0,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    fill: ALPHABET[i] === '·' ? '#c9a66b' : '#ddd4c7',
    'font-family': "'Mona Sans Var', sans-serif",
    'font-size': ALPHABET[i] === '-' ? '16' : '12.5',
    'font-weight': '700',
  }, g);
  t.textContent = ALPHABET[i];
  wheelLabels.push(t);
}

// Build pitch guide ticks and layered embossed glyph groups along tape strip
const glyphSlots = [];
for (let i = 0; i < WORD.length; i++) {
  const cx = TAPE_PAD_X + i * CELL_W + CELL_W / 2;
  const xStart = TAPE_PAD_X + i * CELL_W;

  if (i > 0) {
    el('line', { x1: xStart, y1: -22, x2: xStart, y2: 22 }, pitchGuidesEl);
  }

  const slot = el('g', { transform: `translate(${cx}, 0)`, opacity: 0 }, glyphsEl);

  // Subtle stressed-vinyl punch halo around letter
  const halo = el('ellipse', {
    cx: 0,
    cy: 0,
    rx: 25,
    ry: 21,
    fill: 'rgba(255,255,255,0.12)',
  }, slot);

  // Deep recessed bottom-right trough
  const shadow = el('text', {
    class: 'emboss-glyph',
    x: 2.2,
    y: 2.4,
    fill: '#5c0b07',
    opacity: 0.9,
  }, slot);
  shadow.textContent = WORD[i];

  // Crisp upper-left plastic ridge
  const ridge = el('text', {
    class: 'emboss-glyph',
    x: -1.1,
    y: -1.1,
    fill: '#ffffff',
    opacity: 0.98,
  }, slot);
  ridge.textContent = WORD[i];

  // Stretched pale-white face of embossed PVC
  const face = el('text', {
    class: 'emboss-glyph',
    x: 0,
    y: 0,
    fill: '#f7eee8',
  }, slot);
  face.textContent = WORD[i];

  glyphSlots.push({ slot, halo, shadow, ridge, face });
}

// Target wheel cumulative angle for each letter so rotation always steps crisply
const restIdx = ALPHABET.indexOf('·');
const targetIndices = [restIdx, ...WORD.split('').map((ch) => ALPHABET.indexOf(ch))];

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

// Timeline stages across p in [0, 1]:
// 0.00 -> 0.04 : blank tape loaded, wheel at rest ('·')
// 0.04 -> 0.72 : 9 sequential wheel detents + hammer punches (ends half-embossed at p=0.5 -> 5 letters!)
// 0.72 -> 1.00 : embosser slides left away, wooden crate rises center, finished tape presses flat onto crate rail
const PUNCH_START = 0.06;
const PUNCH_END = 0.70;
const APPLY_START = 0.72;

function render(rawP) {
  const p = clamp01(rawP);
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  // Compute wheel angle & punched letters
  const punchProg = clamp01((p - PUNCH_START) / (PUNCH_END - PUNCH_START));
  const floatStep = punchProg * WORD.length; // 0..9
  const doneCount = Math.min(WORD.length, Math.floor(floatStep + 0.32));
  const stepIdx = Math.min(WORD.length - 1, Math.floor(floatStep));
  const localT = floatStep - Math.floor(floatStep);

  // Rotate wheel so the active character index sits cleanly inside the brass 3 o'clock die window
  let wheelAngle = -restIdx * ANGLE_STEP;
  if (p >= PUNCH_START && p <= PUNCH_END) {
    const prevIdx = targetIndices[stepIdx];
    const nextIdx = targetIndices[stepIdx + 1];
    let delta = nextIdx - prevIdx;
    if (delta > ALPHABET.length / 2) delta -= ALPHABET.length;
    if (delta < -ALPHABET.length / 2) delta += ALPHABET.length;
    const spinT = smooth(clamp01(localT / 0.56));
    wheelAngle = -(prevIdx + delta * spinT) * ANGLE_STEP;
  } else if (p > PUNCH_END) {
    wheelAngle = -targetIndices[WORD.length] * ANGLE_STEP;
  }

  wheelEl.setAttribute('transform', `rotate(${wheelAngle.toFixed(2)})`);

  // Highlight active char on wheel rim
  const activeIdx = doneCount === 0 ? restIdx : targetIndices[Math.min(WORD.length, doneCount)];
  for (let i = 0; i < wheelLabels.length; i++) {
    const isHit = i === activeIdx;
    wheelLabels[i].setAttribute('fill', isHit ? '#ffefcc' : ALPHABET[i] === '·' ? '#c9a66b' : '#b8afa2');
  }

  // Hammer strike dip near end of each detent beat
  let hammerDip = 0;
  let ringAlpha = 0;
  if (p > PUNCH_START && p < PUNCH_END) {
    if (localT > 0.55) {
      const strikeT = (localT - 0.55) / 0.45;
      hammerDip = Math.sin(strikeT * Math.PI);
      ringAlpha = hammerDip * 0.85;
    }
  }
  const armRot = lerp(0, 14, hammerDip);
  hammerArm.setAttribute('transform', `translate(0, -148) rotate(${armRot.toFixed(2)})`);
  strikeRing.setAttribute('opacity', ringAlpha.toFixed(3));
  strikeRing.setAttribute('r', (16 + (1 - hammerDip) * 14).toFixed(1));

  // Update tape length/feed and individual embossed letters
  const applyT = smooth((p - APPLY_START) / (1 - APPLY_START));
  const embossSlideT = smooth((p - APPLY_START) / 0.2);

  // During loading/punching, tape emerges cleanly past the wheel bezel lip (x=444) so all letters stay visible
  const tapeOffsetX = lerp(444, 339, applyT);
  const tapeOffsetY = lerp(392, 392 + 56, applyT);
  tapeAssembly.setAttribute(
    'transform',
    `translate(${tapeOffsetX.toFixed(1)}, ${tapeOffsetY.toFixed(1)})`
  );

  // Show full strip growing cleanly from blank tongue to full 602px
  const visibleW = lerp(468, TAPE_FULL_W, clamp01(punchProg * 0.72 + applyT * 0.28));
  tapeClipRect.setAttribute('width', visibleW.toFixed(1));
  tapeTailNotch.setAttribute('transform', `translate(${(visibleW - 2).toFixed(1)}, 0)`);

  // Fade pitch guides out once tape is fully punched / applied
  pitchGuidesEl.setAttribute('opacity', (1 - smooth((p - 0.65) / 0.2)).toFixed(3));

  for (let i = 0; i < WORD.length; i++) {
    const s = glyphSlots[i];
    const appear = clamp01((floatStep - i - 0.35) / 0.38);
    const e = smooth(appear);
    const popScale = lerp(0.84, 1.0, e);
    const cx = TAPE_PAD_X + i * CELL_W + CELL_W / 2;
    s.slot.setAttribute('opacity', e.toFixed(3));
    s.slot.setAttribute('transform', `translate(${cx}, 0) scale(${popScale.toFixed(3)})`);
  }

  // Embosser pulls off cleanly to the left as the finished strip applies to the crate
  const embossX = lerp(248, -290, embossSlideT);
  const embossY = lerp(392, 372, embossSlideT);
  const embossOp = 1 - smooth((p - 0.78) / 0.14);
  embosserGroup.setAttribute('transform', `translate(${embossX.toFixed(1)}, ${embossY.toFixed(1)})`);
  embosserGroup.setAttribute('opacity', embossOp.toFixed(3));

  // Crate rises into hero position directly underneath the strip, contact shadow locks in
  const crateY = lerp(692, 460, applyT);
  const crateScale = lerp(0.92, 1.0, applyT);
  crateGroup.setAttribute('transform', `translate(640, ${crateY.toFixed(1)}) scale(${crateScale.toFixed(3)})`);
  crateContactShadow.setAttribute('opacity', (applyT * 0.62).toFixed(3));
  appliedSeal.setAttribute('opacity', smooth((p - 0.88) / 0.1).toFixed(3));
  benchMarks.setAttribute('opacity', (lerp(0.28, 0.08, applyT)).toFixed(3));

  // Specular press-roller sheen sweeps across the glossy vinyl once applied
  const sheenT = clamp01((p - 0.82) / 0.16);
  if (sheenT > 0 && sheenT < 1) {
    tapeSheen.setAttribute('x', lerp(-140, 680, sheenT).toFixed(1));
    tapeSheen.setAttribute('opacity', Math.sin(sheenT * Math.PI).toFixed(3));
  } else {
    tapeSheen.setAttribute('opacity', '0');
  }

  // Telemetry readout
  const feedMm = Math.round(lerp(0, 94, clamp01(doneCount / WORD.length)));
  const shownChar = doneCount === 0 ? '·' : WORD[doneCount - 1];
  hudChar.textContent = shownChar;
  hudStep.textContent = `${doneCount} / ${WORD.length}`;
  hudLen.textContent = `${feedMm} mm`;

  if (p < PUNCH_START) {
    hudPhase.textContent = 'Loaded';
    phaseCaption.textContent = 'Scroll to turn wheel & punch tape';
  } else if (p < APPLY_START) {
    hudPhase.textContent = 'Punching';
    phaseCaption.textContent = `Detent ${doneCount} of ${WORD.length} · Embossing "${shownChar}"`;
  } else {
    hudPhase.textContent = 'Applied';
    phaseCaption.textContent = 'Strip notched & pressed onto crate rail';
  }
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduceMotion) {
  render(1);
} else {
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

window.addEventListener('resize', () => ScrollTrigger.refresh());
