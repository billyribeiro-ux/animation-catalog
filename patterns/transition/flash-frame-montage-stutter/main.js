/**
 * Flash-frame montage stutter.
 *
 * Full-bleed frames of the old and new pages alternate in hard cuts — no dissolves, no
 * effects — with the gaps between cuts shrinking every step, so the rhythm accelerates until
 * the montage snaps onto the new page, punches in and locks. Ends about 1.15 s after the
 * click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_AT = 60; // ms after the click for the first cut
const CUT_GAPS = [160, 140, 120, 100, 90, 80, 70, 60, 50]; // shrinking gaps = accelerating stutter
const LOCK_AT = FIRST_AT + CUT_GAPS.reduce((s, g) => s + g, 0) + 60; // the lock is the final cut
const PUNCH_MS = 140; // settle punch on the locked page
const CHIP_MS = 150; // take-slate slam after the lock
const FRAME_POOL = 3; // reused full-bleed frame layers
// ----------------------------------------------------------------------------------------------

const FRAMINGS = {
  a: [
    { art: 4, size: '175%', pos: '24% 30%' },
    { art: 4, size: '255%', pos: '68% 62%' },
    { art: 4, size: '330%', pos: '36% 74%' },
    { art: 4, size: '215%', pos: '58% 12%' },
    { art: 4, size: '290%', pos: '80% 40%' },
  ],
  b: [
    { art: 7, size: '175%', pos: '72% 40%' },
    { art: 7, size: '265%', pos: '24% 66%' },
    { art: 7, size: '205%', pos: '62% 18%' },
    { art: 7, size: '315%', pos: '42% 52%' },
    { art: 7, size: '245%', pos: '15% 35%' },
  ],
};
const WORDS = {
  a: ['NIGHT', 'SIDE A', 'REEL 04', '24 FPS', '04:00'],
  b: ['DAYBREAK', 'SIDE B', 'REEL 05', 'CUT 12', '06:00'],
};
const TAGS = { a: 'NIGHT UNIT · CAM 02', b: 'DAY UNIT · CAM 05' };

const pages = {
  a: document.querySelector('[data-page="a"]'),
  b: document.querySelector('[data-page="b"]'),
};
const chips = {
  a: document.querySelector('[data-chip="a"]'),
  b: document.querySelector('[data-chip="b"]'),
};
const pool = [...document.querySelectorAll('[data-frame]')];

let running = false;
let cur = 'a';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - (1 - t) ** 3;

function showFrame(spec, side, index) {
  const el = pool[index % FRAME_POOL];
  pool.forEach((p) => {
    if (p !== el) p.style.visibility = 'hidden';
  });
  const art = el.querySelector('[data-art]');
  art.style.backgroundImage = `url('/assets/abstract-0${spec.art}.jpg')`;
  art.style.backgroundSize = spec.size;
  art.style.backgroundPosition = spec.pos;
  el.querySelector('[data-word]').textContent = WORDS[side][spec.i];
  el.querySelector('[data-tag]').textContent = TAGS[side];
  el.classList.toggle('frame--b', side === 'b');
  el.style.visibility = 'visible';
}

function run() {
  if (running) return;
  running = true;
  const to = cur === 'a' ? 'b' : 'a';
  // Frames alternate: the destination leads, then the origin answers, five rounds.
  const cuts = [];
  for (let i = 0; i < 5; i++) {
    cuts.push({ side: to, i });
    cuts.push({ side: from0(cur), i });
  }
  const times = cuts.map((_, i) => FIRST_AT + CUT_GAPS.slice(0, i).reduce((s, g) => s + g, 0));
  const t0 = performance.now();
  let lastShown = -1;

  const frame = (now) => {
    const el = now - t0;
    if (el < LOCK_AT) {
      let shown = -1;
      for (let i = 0; i < times.length; i++) if (el >= times[i]) shown = i;
      if (shown >= 0 && shown !== lastShown) {
        const c = cuts[shown];
        showFrame(FRAMINGS[c.side][c.i], c.side, shown);
        lastShown = shown;
      }
      requestAnimationFrame(frame);
      return;
    }
    // Lock: kill the montage, land on the new page, punch in and slam the take slate.
    pool.forEach((p) => {
      p.style.visibility = 'hidden';
    });
    pages[cur].style.visibility = 'hidden';
    pages[to].style.visibility = 'visible';
    const punch = clamp01((el - LOCK_AT) / PUNCH_MS);
    pages[to].style.transform = `scale(${(1.045 - 0.045 * outCubic(punch)).toFixed(4)})`;
    const cp = clamp01((el - LOCK_AT - 20) / CHIP_MS);
    const e = outCubic(cp);
    chips[to].style.opacity = e.toFixed(3);
    chips[to].style.transform = `scale(${(2.3 - 1.3 * e).toFixed(3)}) rotate(${(-12 + 8 * e).toFixed(2)}deg)`;
    if (el >= LOCK_AT + Math.max(PUNCH_MS, CHIP_MS + 20)) {
      pages[to].style.transform = 'none';
      cur = to;
      running = false;
      return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function from0(side) {
  return side; // named for clarity in buildCuts: the page we are leaving
}

document.querySelector('#cut-btn').addEventListener('click', run);
document.querySelector('#back-btn').addEventListener('click', run);
