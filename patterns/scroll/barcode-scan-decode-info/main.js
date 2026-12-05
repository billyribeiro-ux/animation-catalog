/**
 * Barcode scan decode. Scroll drags a red laser down a generated barcode; each segment the
 * beam has passed resolves to full ink and lights its check digits, while consignment rows
 * slide into the info panel and a stamp locks in when the scan completes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 6;                                 // segments in the barcode
const SEG_ON = [0.06, 0.22, 0.38, 0.54, 0.7, 0.86]; // progress that resolves each segment
const STAMP_AT = 0.9;                               // progress where the decoded stamp locks in
// -----------------------------------------------------------------------------------------------

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const scan = document.querySelector('[data-scan]');
const barcode = document.querySelector('[data-barcode]');
const laser = document.querySelector('[data-laser]');
const veil = document.querySelector('[data-veil]');
const readout = document.querySelector('[data-readout]');
const stamp = document.querySelector('[data-stamp]');
const rows = [...document.querySelectorAll('[data-thresh]')];
const segs = [];

for (let s = 0; s < SEGMENTS; s++) {
  const seg = document.createElement('div');
  seg.className = 'seg';
  const bars = document.createElement('div');
  bars.className = 'bars';
  const count = 8 + Math.floor(rand() * 5);
  for (let i = 0; i < count; i++) {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.flexGrow = (rand() < 0.3 ? 3 : 1).toFixed(2);
    bars.append(bar);
  }
  const code = document.createElement('div');
  code.className = 'code';
  let digits = '';
  for (let i = 0; i < 7; i++) digits += Math.floor(rand() * 10);
  code.textContent = digits;
  seg.append(bars, code);
  barcode.append(seg);
  segs.push(seg);
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - (1 - x) ** 3;

function render(p) {
  const travel = Math.max(0, scan.clientHeight - 2);
  const y = p * travel;
  laser.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
  veil.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
  segs.forEach((seg, i) => seg.classList.toggle('on', p >= SEG_ON[i]));
  rows.forEach((row) => {
    const a = easeOut(clamp01((p - parseFloat(row.dataset.thresh)) / 0.06));
    row.style.opacity = a.toFixed(3);
    row.style.transform = 'translateY(' + ((1 - a) * 14).toFixed(1) + 'px)';
    row.classList.toggle('done', a >= 1);
  });
  const sa = easeOut(clamp01((p - STAMP_AT) / 0.08));
  stamp.style.opacity = sa.toFixed(3);
  stamp.style.transform = 'scale(' + (0.92 + sa * 0.08).toFixed(3) + ')';
  readout.textContent = p >= 0.995
    ? 'SCAN 100% · LOCKED'
    : 'SCAN ' + String(Math.round(p * 100)).padStart(3, '0') + '%';
}

render(0);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => render(self.progress),
});
