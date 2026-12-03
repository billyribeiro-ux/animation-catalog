/**
 * Barcode scan label reveal: a glowing red optical scanner line sweeps horizontally across a
 * stylized Code-128 barcode, illuminating bars under the beam and progressively decoding the
 * product title and SKU directly below.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPECIMENS = [
  { title: 'OP-7 FIELD RECORDER', sku: 'SKU 8904-112-KR', batch: 'KYOTO // LOT 26-B', seed: 19 },
  { title: 'MK-4 THERMAL DECK', sku: 'SKU 4420-889-JP', batch: 'OSAKA // LOT 14-A', seed: 47 },
  { title: 'VX-2 ANALOG MATRIX', sku: 'SKU 7103-554-DE', batch: 'BERLIN // LOT 08-C', seed: 83 },
];
const SCAN_DURATION = 2.1; // seconds for the red scanner beam to cross the full barcode
const HOLD_DURATION = 0.85; // seconds the decoded label locks before advancing
const DECODE_WINDOW = 0.14; // normalized width of the red scrambling decode front
const CIPHER = '0123456789ABCDEF/#X';
const WARMUP_SEC = 0.55; // clock offset so the initial frame opens mid-scan
// ---------------------------------------------------------------------------------------------

const barcodeSvg = document.querySelector('[data-barcode]');
const frameEl = document.querySelector('[data-frame]');
const laserEl = document.querySelector('[data-laser]');
const titleEl = document.querySelector('[data-title]');
const skuEl = document.querySelector('[data-sku]');
const batchEl = document.querySelector('[data-batch]');
const statusEl = document.querySelector('[data-status]');
const statusTextEl = document.querySelector('[data-status-text]');
const percentEl = document.querySelector('[data-percent]');
const unitEl = document.querySelector('[data-unit]');
const parityEl = document.querySelector('[data-parity]');
const rescanBtn = document.querySelector('[data-rescan]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const cyclePerItem = SCAN_DURATION + HOLD_DURATION;
const easeSweep = gsap.parseEase('sine.inOut');

let bars = [];
let builtSpecimen = -1;
let clockOffset = WARMUP_SEC;
let startMs = performance.now();

function buildBarcode(seed) {
  barcodeSvg.innerHTML = '';
  bars = [];
  let s = seed * 997;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  let cursor = 6;
  const totalWidth = 628;
  while (cursor < totalWidth) {
    const barW = Math.round(2 + rand() * 8.5);
    const gapW = Math.round(2.5 + rand() * 6.5);
    const shortBar = rand() > 0.82;
    const h = shortBar ? 96 : 114;
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(cursor));
    rect.setAttribute('y', '3');
    rect.setAttribute('width', String(Math.min(barW, totalWidth - cursor)));
    rect.setAttribute('height', String(h));
    rect.setAttribute('fill', '#141519');
    barcodeSvg.appendChild(rect);
    bars.push({
      el: rect,
      normX: (cursor + barW * 0.5) / 640,
      lastLit: false,
    });
    cursor += barW + gapW;
  }
}

function renderDecodedText(target, text, progress, tickStep) {
  const len = text.length;
  let html = '';
  for (let i = 0; i < len; i++) {
    const ch = text[i];
    if (ch === ' ') {
      html += ' ';
      continue;
    }
    const pos = (i + 0.5) / len;
    if (progress >= pos) {
      html += ch;
    } else if (progress >= pos - DECODE_WINDOW) {
      const idx = (i * 7 + tickStep * 3) % CIPHER.length;
      html += `<span class="front">${CIPHER[idx]}</span>`;
    } else {
      const idx = (i * 11 + 5) % CIPHER.length;
      html += `<span class="pending">${CIPHER[idx]}</span>`;
    }
  }
  target.innerHTML = html;
}

function render(nowSec) {
  const elapsed = nowSec + clockOffset;
  const specimenIndex = Math.floor(elapsed / cyclePerItem) % SPECIMENS.length;
  const local = elapsed % cyclePerItem;
  const specimen = SPECIMENS[specimenIndex];

  if (builtSpecimen !== specimenIndex) {
    buildBarcode(specimen.seed);
    builtSpecimen = specimenIndex;
    unitEl.textContent = `UNIT 0${specimenIndex + 1} / 0${SPECIMENS.length}`;
  }

  const scanning = local < SCAN_DURATION;
  const rawProgress = scanning ? local / SCAN_DURATION : 1;
  const progress = scanning ? easeSweep(rawProgress) : 1;
  const frameWidth = frameEl.clientWidth || 640;

  laserEl.style.transform = `translate3d(${(progress * frameWidth).toFixed(2)}px, 0, 0)`;
  laserEl.style.opacity = scanning ? '1' : '0.18';

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const lit = scanning && Math.abs(bar.normX - progress) < 0.032;
    if (lit !== bar.lastLit) {
      bar.el.setAttribute('fill', lit ? '#ff1f3a' : '#141519');
      bar.lastLit = lit;
    }
  }

  const tickStep = Math.floor(elapsed * 22);
  renderDecodedText(titleEl, specimen.title, progress, tickStep);
  renderDecodedText(skuEl, specimen.sku, Math.min(1, progress * 1.06), tickStep + 4);
  renderDecodedText(batchEl, specimen.batch, Math.min(1, Math.max(0, (progress - 0.12) * 1.18)), tickStep + 9);

  percentEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
  statusEl.classList.toggle('is-locked', !scanning);
  statusTextEl.textContent = scanning ? 'SCANNING' : 'DECODED';
  parityEl.textContent = scanning
    ? `LASER X ${Math.round(progress * 640).toString().padStart(3, '0')}MM · LOCKING`
    : `CHECKSUM OK · ${specimen.sku}`;
}

rescanBtn.addEventListener('click', () => {
  const elapsed = (performance.now() - startMs) / 1000 + clockOffset;
  const currentIndex = Math.floor(elapsed / cyclePerItem) % SPECIMENS.length;
  startMs = performance.now();
  clockOffset = ((currentIndex + 1) % SPECIMENS.length) * cyclePerItem;
});

render(0);
gsap.ticker.add(() => {
  render((performance.now() - startMs) / 1000);
});
