import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const START_AT = 0.08;
const SPAN = 0.78;
const LINE_WINDOW = 0.24;

const LINES = [
  'Light lingers late along the limestone quay,',
  'Ash settles softly where the barges sleep.',
  'Night folds its iron shutters on the bay,',
  'Tides keep their counsel in the channel deep.',
  'Each window holds a single ember bright,',
  'Red signals answer from the outer pier—',
  'Names carved in fog remember how to steer.',
];

const poemCol = document.getElementById('poemCol');
const railTrack = document.getElementById('railTrack');
const keySlots = document.getElementById('keySlots');
const keyWord = document.getElementById('keyWord');
const statusLabel = document.getElementById('statusLabel');
const statusValue = document.getElementById('statusValue');
const statusBadge = document.getElementById('statusBadge');
const railCaption = document.getElementById('railCaption');
const bracketL = document.getElementById('bracketL');
const bracketR = document.getElementById('bracketR');
const railTint = document.getElementById('railTint');
const lanternFlame = document.getElementById('lanternFlame');
const lanternCore = document.getElementById('lanternCore');
const phaseNote = document.getElementById('phaseNote');
const footFill = document.getElementById('footFill');

const items = [];
const pips = [];

LINES.forEach((text, i) => {
  const first = text[0];
  const rest = text.slice(1);

  const lineEl = document.createElement('div');
  lineEl.className = 'verse-line';
  lineEl.innerHTML = `
    <span class="leader"></span>
    <span class="initial-wrap">
      <span class="initial-halo"></span>
      <span class="initial-ring"></span>
      <span class="initial-char">${first}</span>
    </span>
    <span class="rest-line">${rest}</span>
  `;
  poemCol.appendChild(lineEl);

  const cell = document.createElement('div');
  cell.className = 'rail-cell';
  cell.innerHTML = `<span class="rail-index">0${i + 1}</span><span class="rail-glyph">${first}</span>`;
  railTrack.appendChild(cell);

  const pip = document.createElement('div');
  pip.className = 'key-pip';
  keySlots.appendChild(pip);
  pips.push(pip);

  items.push({
    first,
    char: lineEl.querySelector('.initial-char'),
    halo: lineEl.querySelector('.initial-halo'),
    ring: lineEl.querySelector('.initial-ring'),
    rest: lineEl.querySelector('.rest-line'),
    leader: lineEl.querySelector('.leader'),
    railGlyph: cell.querySelector('.rail-glyph'),
    railIndex: cell.querySelector('.rail-index'),
  });
});

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function lerpColor(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

const INK = [28, 25, 21];
const SOFT = [108, 99, 89];
const RUBRIC = [184, 31, 42];

function render(p) {
  const gap = (SPAN - LINE_WINDOW) / (items.length - 1);
  let litCount = 0;
  let letters = '';

  items.forEach((it, idx) => {
    const start = START_AT + idx * gap;
    const u = clamp01((p - start) / LINE_WINDOW);
    const e = easeOutCubic(u);

    // Initial blooms rubric red and swells dramatically while igniting, settles slightly bold & larger
    const bloomPeak = Math.sin(u * Math.PI);
    const scale = 1 + e * 0.24 + bloomPeak * 0.26;
    it.char.style.color = lerpColor(INK, RUBRIC, e);
    it.char.style.fontWeight = String(Math.round(500 + e * 240));
    it.char.style.transform = `scale(${scale.toFixed(3)})`;

    // Soft ink halo & expanding rubric ring
    const haloOpacity = e * 0.45 + bloomPeak * 0.55;
    it.halo.style.opacity = haloOpacity.toFixed(3);
    it.halo.style.transform = `scale(${(0.35 + e * 0.65 + bloomPeak * 0.45).toFixed(3)})`;

    it.ring.style.opacity = (bloomPeak * 0.9).toFixed(3);
    it.ring.style.transform = `scale(${(0.55 + u * 1.15).toFixed(3)})`;

    // Rest of line quietly steps back once the spine takes over
    const dimT = clamp01((p - 0.62) / 0.34);
    it.rest.style.color = lerpColor(INK, SOFT, dimT * 0.85);

    // Connector rule draws left toward margin rail
    const lineDraw = easeOutCubic(clamp01((u - 0.16) / 0.62));
    it.leader.style.opacity = (lineDraw * (1 - dimT * 0.35)).toFixed(3);
    it.leader.style.transform = `scaleX(${lineDraw.toFixed(3)})`;

    // Vertical margin rail glyph locks into place
    const railT = easeOutCubic(clamp01((u - 0.26) / 0.68));
    it.railGlyph.style.opacity = railT.toFixed(3);
    it.railGlyph.style.transform = `translateX(${((1 - railT) * 28).toFixed(1)}px) scale(${(0.74 + railT * 0.26).toFixed(3)})`;
    it.railIndex.style.opacity = (railT * 0.85).toFixed(3);

    pips[idx].style.background = railT > 0.3 ? '#b81f2a' : '#d8cfc0';

    if (u > 0.35) {
      litCount++;
      letters += it.first;
    } else {
      letters += '·';
    }
  });

  // Final vertical bracket framing LANTERN
  const resolveT = easeOutCubic(clamp01((p - 0.78) / 0.2));
  bracketL.setAttribute('opacity', resolveT.toFixed(3));
  bracketR.setAttribute('opacity', resolveT.toFixed(3));
  railTint.setAttribute('opacity', (resolveT * 0.055).toFixed(3));
  railCaption.style.opacity = resolveT.toFixed(3);

  lanternFlame.setAttribute('opacity', (0.08 + (litCount / items.length) * 0.26).toFixed(3));
  lanternCore.setAttribute('opacity', (0.14 + (litCount / items.length) * 0.82).toFixed(3));

  keyWord.textContent = letters.split('').join(' ');
  footFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (litCount === 0) {
    statusLabel.textContent = 'STANZA';
    statusValue.textContent = 'PLAIN TEXT';
    statusValue.style.color = '#1c1915';
    statusBadge.style.borderColor = '#d8cfc0';
    phaseNote.textContent = 'Scroll to rubricate';
  } else if (litCount < items.length) {
    statusLabel.textContent = 'EXPOSING';
    statusValue.textContent = `${litCount} / 7 INITIALS`;
    statusValue.style.color = '#b81f2a';
    statusBadge.style.borderColor = 'rgba(184, 31, 42, 0.42)';
    phaseNote.textContent = 'Reading down the margin';
  } else {
    statusLabel.textContent = 'KEY';
    statusValue.textContent = 'LANTERN';
    statusValue.style.color = '#b81f2a';
    statusBadge.style.borderColor = '#b81f2a';
    phaseNote.textContent = 'Acrostic revealed';
  }
}

render(0);

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
