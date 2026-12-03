/**
 * Decode alphabet ratchet: each letter aperture advances sequentially through A-Z with a crisp
 * mechanical detent per tooth until its brass pawl catches and locks the target glyph.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['CHRONOGRAM', 'INSTRUMENT', 'CALIBRATED'];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const STEP_RATE = 6.8; // alphabet detents stepped per second
const COL_DELAY = 0.11; // seconds of left-to-right stagger before each drum begins stepping
const DWELL_RATIO = 0.72; // share of each detent seated on the tooth before snapping to the next
const HOLD = 1.4; // seconds the locked word rests before ratcheting to the next word
const SLOT_PX = 68; // vertical pitch between adjacent letters on each drum reel
const WARMUP = 0.25; // seconds pre-elapsed on open so early letters are stepping immediately
// ---------------------------------------------------------------------------------------------

const LEN = WORDS[0].length;
const detentEase = gsap.parseEase('back.out(1.7)');

const drumsEl = document.querySelector('[data-drums]');
const lockedEl = document.querySelector('[data-locked]');
const modeEl = document.querySelector('[data-mode]');
const wordIdxEl = document.querySelector('[data-word-idx]');
const rateEl = document.querySelector('[data-rate]');
rateEl.textContent = `${STEP_RATE.toFixed(1)} HZ`;

// Precompute exact forward A->Z step counts for each word transition.
const transitions = WORDS.map((targetWord, w) => {
  const prevWord = w === 0 ? 'A'.repeat(LEN) : WORDS[w - 1];
  let maxEnd = 0;
  const cols = Array.from({ length: LEN }, (_, i) => {
    const startIdx = ALPHABET.indexOf(prevWord[i]);
    const endIdx = ALPHABET.indexOf(targetWord[i]);
    const forward = (endIdx - startIdx + 26) % 26;
    const totalSteps = forward === 0 ? 26 : forward;
    const delay = i * COL_DELAY;
    const endAt = delay + totalSteps / STEP_RATE;
    if (endAt > maxEnd) maxEnd = endAt;
    return { startIdx, endIdx, totalSteps, delay };
  });
  return { cols, runDuration: maxEnd, totalDuration: maxEnd + HOLD };
});

const LOOP_DURATION = transitions.reduce((sum, item) => sum + item.totalDuration, 0);

// Build the 10 mechanical drum apertures.
const drums = Array.from({ length: LEN }, () => {
  const drum = document.createElement('div');
  drum.className = 'drum';

  const aperture = document.createElement('div');
  aperture.className = 'aperture';

  const reelWindow = document.createElement('div');
  reelWindow.className = 'reel-window';

  const reel = document.createElement('div');
  reel.className = 'reel';

  const prevGlyph = document.createElement('span');
  prevGlyph.className = 'glyph';
  const currGlyph = document.createElement('span');
  currGlyph.className = 'glyph';
  const nextGlyph = document.createElement('span');
  nextGlyph.className = 'glyph';

  reel.append(prevGlyph, currGlyph, nextGlyph);
  reelWindow.appendChild(reel);
  aperture.appendChild(reelWindow);

  const meta = document.createElement('div');
  meta.className = 'drum-meta';
  const pawlRow = document.createElement('div');
  pawlRow.className = 'pawl-row';
  const idxLabel = document.createElement('span');
  const pawl = document.createElement('span');
  pawl.className = 'pawl';
  pawlRow.append(idxLabel, pawl);

  const track = document.createElement('div');
  track.className = 'track';
  const fill = document.createElement('div');
  fill.className = 'track-fill';
  track.appendChild(fill);

  meta.append(pawlRow, track);
  drum.append(aperture, meta);
  drumsEl.appendChild(drum);

  return { drum, reel, prevGlyph, currGlyph, nextGlyph, idxLabel, fill };
});

function pickTransition(loopTime) {
  let acc = 0;
  for (let i = 0; i < transitions.length; i++) {
    const tr = transitions[i];
    if (loopTime < acc + tr.totalDuration) {
      return { index: i, tr, local: loopTime - acc };
    }
    acc += tr.totalDuration;
  }
  return { index: 0, tr: transitions[0], local: 0 };
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function render(elapsed) {
  const t = (elapsed + WARMUP) % LOOP_DURATION;
  const { index, tr, local } = pickTransition(t);
  let lockedCount = 0;

  for (let i = 0; i < LEN; i++) {
    const col = tr.cols[i];
    const ui = drums[i];
    const activeTime = Math.max(0, local - col.delay);
    const rawStep = reduced ? col.totalSteps : Math.min(col.totalSteps, activeTime * STEP_RATE);
    const locked = rawStep >= col.totalSteps;
    if (locked) lockedCount++;

    const stepInt = Math.floor(rawStep);
    const frac = rawStep - stepInt;
    // Seated cleanly on the tooth for most of the beat, then snappy detent click to next letter.
    let travel = 0;
    if (!locked && frac > DWELL_RATIO) {
      const u = (frac - DWELL_RATIO) / (1 - DWELL_RATIO);
      travel = detentEase(u);
    }

    const currAlpha = (col.startIdx + stepInt) % 26;
    const prevAlpha = (currAlpha + 25) % 26;
    const nextAlpha = (currAlpha + 1) % 26;

    ui.prevGlyph.textContent = ALPHABET[prevAlpha];
    ui.currGlyph.textContent = ALPHABET[currAlpha];
    ui.nextGlyph.textContent = ALPHABET[nextAlpha];
    ui.reel.style.transform = `translate3d(0, ${(-travel * SLOT_PX).toFixed(2)}px, 0)`;

    ui.drum.classList.toggle('is-locked', locked);
    ui.idxLabel.textContent = `${String(currAlpha + 1).padStart(2, '0')}/26`;
    ui.fill.style.transform = `scaleX(${(rawStep / col.totalSteps).toFixed(4)})`;
  }

  lockedEl.textContent = `${String(lockedCount).padStart(2, '0')} / ${LEN}`;
  modeEl.textContent = lockedCount === LEN ? 'LOCKED' : 'RATCHETING';
  wordIdxEl.textContent = `${String(index + 1).padStart(2, '0')} / 0${WORDS.length}`;
}

render(0);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
