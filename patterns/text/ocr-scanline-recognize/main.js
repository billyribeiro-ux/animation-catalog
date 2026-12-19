/**
 * OCR scanline recognize. The page is a pure function of one clock: a scan head travels the
 * aged sheet once per loop, a crisp copy of the type is un-clipped behind its light bar, word
 * bounding boxes pop in as the bar passes them, and one low-confidence word flickers through
 * wrong guesses before it locks. After the pass the boxes wash out to leave the clean page,
 * the head travels back up re-smudging the sheet, and the loop starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.0; // seconds per loop
const SCAN_DUR = 3.4; // seconds for the scan head to travel the sheet
const BOX_FADE_A = 3.45; // the bounding boxes start washing out here
const BOX_FADE_B = 4.0; // ...and are gone by here, leaving the clean page
const HOLD_END = 6.8; // the clean page holds until here
const REWIND_END = 7.55; // the head is back at the top by here
const FLICKER_HOLD = 1.35; // seconds the low-confidence word flickers before it locks
const CANDIDATES = ['Recieved', 'Receired', 'Recieved']; // wrong guesses, same length
const WORD_TRUE = 'Received';
const BAR_H = 84; // light bar height in px
// ---------------------------------------------------------------------------------------------

const LINES = [
  { k: 'h', t: 'FIELD INTAKE — SLIP 0417' },
  { k: '', t: '' },
  { k: 't', t: 'Feb. 4th, 1957' },
  { k: '', t: '' },
  { k: 't', t: 'Received today the spring' },
  { k: 't', t: 'consignment, twelve crates,' },
  { k: 't', t: 'two sprung at the seams.' },
  { k: '', t: '' },
  { k: 't', t: 'Straw across the loading floor.' },
  { k: 't', t: 'The brass fittings arrived' },
  { k: 't', t: 'untarnished; the ribbon stock' },
  { k: 't', t: 'did not. Filed under B.' },
];

const paper = document.querySelector('[data-paper]');
const sheet = document.querySelector('[data-sheet]');
const base = document.querySelector('[data-base]');
const crisp = document.querySelector('[data-crisp]');
const boxesEl = document.querySelector('[data-boxes]');
const bar = document.querySelector('[data-bar]');
const beam = document.querySelector('[data-beam]');
const dust = document.querySelector('[data-dust]');
const scanEl = document.querySelector('[data-scan]');
const pctEl = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');
const statusChip = document.querySelector('[data-status-chip]');
const statusEl = document.querySelector('[data-status]');
const countsEl = document.querySelector('[data-counts]');

const tag = document.createElement('span');
tag.className = 'tag';
boxesEl.appendChild(tag);

let flipMarked = false;
const html = LINES.map((line) => {
  if (!line.t) return '';
  if (line.k === 'h') return `<span class="hl">${line.t}</span>`;
  return line.t
    .split(' ')
    .map((w) => {
      const flip = !flipMarked && w === WORD_TRUE;
      if (flip) flipMarked = true;
      return `<span class="w${flip ? ' flip' : ''}">${w}</span>`;
    })
    .join(' ');
}).join('\n');
base.innerHTML = html;
crisp.innerHTML = html;

const words = [...crisp.querySelectorAll('.w')];
const flipIdx = words.findIndex((w) => w.classList.contains('flip'));
let boxes = [];
let H = 1;
let padTop = 0;
let fs = 2; // flicker start, derived from the word's position on the sheet

function layout() {
  sheet.style.fontSize = (paper.clientWidth * 0.041).toFixed(2) + 'px';
  H = Math.max(1, crisp.offsetHeight);
  padTop = base.offsetTop;
  boxes.forEach((b) => b.el.remove());
  boxes = words.map((s) => {
    const el = document.createElement('i');
    el.className = 'box';
    el.style.width = s.offsetWidth + 'px';
    el.style.height = s.offsetHeight + 'px';
    el.style.transform = `translate(${s.offsetLeft}px, ${s.offsetTop}px)`;
    boxesEl.appendChild(el);
    return { el, y: s.offsetTop + s.offsetHeight };
  });
  fs = (SCAN_DUR * boxes[flipIdx].y) / H + 0.05;
  tag.style.transform = `translate(${words[flipIdx].offsetLeft}px, ${words[flipIdx].offsetTop - 26}px)`;
  countsEl.textContent = `${String(LINES.filter((l) => l.t).length).padStart(2, '0')} LINES · ${words.length} TOKENS`;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - v) * (1 - v);

function render(now) {
  lastNow = now;
  const t = ((now - t0) / 1000) % LOOP;
  let p; // head progress 0..1 over the sheet
  if (t < SCAN_DUR) p = t / SCAN_DUR;
  else if (t < HOLD_END) p = 1;
  else if (t < REWIND_END) p = 1 - (t - HOLD_END) / (REWIND_END - HOLD_END);
  else p = 0;
  const scanY = p * H;
  crisp.style.clipPath = `inset(0px 0px ${Math.max(0, H - scanY).toFixed(1)}px 0px)`;

  let barA = 0;
  if (t < SCAN_DUR + 0.15) barA = Math.min(1, t / 0.2, (SCAN_DUR + 0.15 - t) / 0.3);
  else if (t >= HOLD_END && t < REWIND_END + 0.1) barA = Math.min(1, (t - HOLD_END) / 0.2, (REWIND_END + 0.1 - t) / 0.3);
  const y = padTop + scanY;
  bar.style.opacity = barA.toFixed(3);
  bar.style.transform = `translateY(${(y - BAR_H / 2).toFixed(1)}px)`;
  beam.style.opacity = barA.toFixed(3);
  beam.style.transform = `translateY(${(y - 1).toFixed(1)}px)`;
  dust.style.opacity = (barA * 0.55).toFixed(3);
  dust.style.transform = `translateY(${(y - 11).toFixed(1)}px)`;

  const endFade = t < BOX_FADE_A ? 1 : t < BOX_FADE_B ? 1 - (t - BOX_FADE_A) / (BOX_FADE_B - BOX_FADE_A) : 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const a = clamp01((scanY - b.y) / 14);
    const fresh = easeOut(clamp01((t - (SCAN_DUR * b.y) / H) / 0.7));
    b.el.style.opacity = (a * (0.95 - 0.63 * fresh) * endFade).toFixed(3);
  }

  const settle = fs + FLICKER_HOLD;
  if (t >= fs && t < settle) {
    const idx = Math.min(CANDIDATES.length - 1, Math.floor(((t - fs) / FLICKER_HOLD) * CANDIDATES.length));
    if (words[flipIdx].textContent !== CANDIDATES[idx]) words[flipIdx].textContent = CANDIDATES[idx];
    words[flipIdx].classList.add('bad');
    boxes[flipIdx].el.style.borderColor = '#c2410c';
    boxes[flipIdx].el.style.borderWidth = '2px';
    tag.textContent = `conf ${['62%', '58%', '61%'][idx]} · fixing`;
    tag.classList.remove('ok');
  } else if (t >= settle) {
    if (words[flipIdx].textContent !== WORD_TRUE) words[flipIdx].textContent = WORD_TRUE;
    words[flipIdx].classList.remove('bad');
    boxes[flipIdx].el.style.borderColor = 'rgba(150, 75, 30, 0.5)';
    boxes[flipIdx].el.style.borderWidth = '1px';
    tag.textContent = 'conf 98% · locked';
    tag.classList.add('ok');
  }
  let tagA = 0;
  if (t >= fs) tagA = clamp01((t - fs) / 0.15) * endFade;
  tag.style.opacity = tagA.toFixed(3);

  const pct = Math.round(p * 100);
  scanEl.textContent = `${String(pct).padStart(3, '0')}%`;
  pctEl.textContent = String(pct).padStart(3, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
  let status = 'STANDBY';
  let cls = '';
  if (t >= 0.15 && t < REWIND_END) {
    if (t >= SCAN_DUR && t < HOLD_END) {
      status = 'PAGE READY';
      cls = 'ok';
    } else if (t < fs) {
      status = 'READING';
    } else if (t < settle) {
      status = 'FIXING TOKEN';
      cls = 'warn';
    } else {
      status = 'READING';
    }
  }
  statusEl.textContent = status;
  statusChip.classList.toggle('warn', cls === 'warn');
  statusChip.classList.toggle('ok', cls === 'ok');
}

let t0 = 0;
let lastNow = 0;
function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.fonts.ready.then(() => {
  layout();
  if (reduced) {
    t0 = performance.now() - 4500;
    render(performance.now());
    return;
  }
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});

new ResizeObserver(() => {
  layout();
  if (t0) render(lastNow || performance.now());
}).observe(paper);
