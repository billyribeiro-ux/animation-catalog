/**
 * Binary decode cascade: a diagonal wave sweeps across fixed-width character cells, flipping
 * dim binary digits into an electric emerald cascade frontier before locking each slot into
 * crisp readable typography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  { lines: ['QUANTUM KEY', 'ESTABLISHED'], sub: 'SHA-256 MERKLE ROOT CONFIRMED · HANDSHAKE OK' },
  { lines: ['CIPHER GATE', 'INITIALIZED'], sub: 'EPHEMERAL SESSION ENTROPY · ZERO DRIFT LOCK' },
  { lines: ['TRUST PROOF', 'SIGNAL LOCK'], sub: 'ELLIPTIC SIGNATURE VERIFIED · NODE 07 READY' },
];
const CASCADE_DURATION = 2.6; // seconds for the binary wave to decode a full phrase
const HOLD_DURATION = 0.55; // seconds the solved phrase rests before cycling
const FLIP_HZ = 18; // binary 0/1 flips per second inside the active frontier
const FRONTIER_WIDTH = 0.28; // normalized width of the glowing binary cascade band
// ---------------------------------------------------------------------------------------------

const PHRASE_SPAN = CASCADE_DURATION + HOLD_DURATION;
const headlineEl = document.querySelector('[data-headline]');
const subEl = document.querySelector('[data-sub]');
const phaseOut = document.querySelector('[data-phase]');
const barFill = document.querySelector('[data-bar]');
const pctOut = document.querySelector('[data-pct]');
const nextBtn = document.querySelector('[data-next]');

let activePhraseIndex = -1;
let cells = [];
let subTarget = '';
let timeBias = 0.45;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function buildPhrase(phraseIndex) {
  const phrase = PHRASES[phraseIndex];
  headlineEl.innerHTML = '';
  headlineEl.setAttribute('aria-label', phrase.lines.join(' '));
  cells = [];
  subTarget = phrase.sub;

  const maxOrder = Math.max(
    1,
    ...phrase.lines.flatMap((line, row) =>
      [...line].map((_, col) => col + row * 3.4),
    ),
  );

  phrase.lines.forEach((line, row) => {
    const lineEl = document.createElement('span');
    lineEl.className = 'cascade-line';
    [...line].forEach((ch, col) => {
      const span = document.createElement('span');
      const isSpace = ch === ' ';
      span.className = isSpace ? 'bit-cell space' : 'bit-cell raw';
      span.textContent = isSpace ? '\u00A0' : '0';
      lineEl.appendChild(span);
      if (!isSpace) {
        cells.push({
          el: span,
          char: ch,
          order: (col + row * 3.4) / maxOrder,
          seed: row * 41 + col * 17 + phraseIndex * 97,
        });
      }
    });
    headlineEl.appendChild(lineEl);
  });
}

function renderSub(progress, tick) {
  const len = subTarget.length;
  const cursor = progress * (len + 10) - 4;
  let html = '';
  for (let i = 0; i < len; i++) {
    const ch = subTarget[i];
    if (ch === ' ') {
      html += ' ';
    } else if (i < cursor - 5) {
      html += `<span class="done-char">${ch}</span>`;
    } else if (i < cursor) {
      const bit = hash(tick * 19 + i * 7) > 0.5 ? '1' : '0';
      html += `<span class="active-bit">${bit}</span>`;
    } else {
      const bit = hash(Math.floor(tick / 3) * 13 + i * 5) > 0.5 ? '1' : '0';
      html += bit;
    }
  }
  subEl.innerHTML = html;
}

function render(seconds) {
  const elapsed = seconds + timeBias;
  const phraseIndex = Math.floor(elapsed / PHRASE_SPAN) % PHRASES.length;
  if (phraseIndex !== activePhraseIndex) {
    activePhraseIndex = phraseIndex;
    buildPhrase(phraseIndex);
  }

  const local = elapsed % PHRASE_SPAN;
  const progress = Math.min(1, local / CASCADE_DURATION);
  const wave = -FRONTIER_WIDTH + progress * (1 + FRONTIER_WIDTH * 1.45);
  const fastTick = Math.floor(elapsed * FLIP_HZ);
  const slowTick = Math.floor(elapsed * 4);

  let solvedCount = 0;
  cells.forEach((cell) => {
    const dist = cell.order - wave;
    if (dist < -0.1) {
      cell.el.textContent = cell.char;
      cell.el.className = 'bit-cell solved';
      gsap.set(cell.el, { y: 0 });
      solvedCount++;
    } else if (dist < 0) {
      cell.el.textContent = cell.char;
      cell.el.className = 'bit-cell locking';
      gsap.set(cell.el, { y: 0 });
      solvedCount++;
    } else if (dist < FRONTIER_WIDTH) {
      const bit = hash(fastTick * 23 + cell.seed) > 0.5 ? '1' : '0';
      const drop = (1 - dist / FRONTIER_WIDTH) * -7 + 3;
      cell.el.textContent = bit;
      cell.el.className = 'bit-cell frontier';
      gsap.set(cell.el, { y: drop });
    } else {
      const bit = hash(slowTick * 11 + cell.seed) > 0.5 ? '1' : '0';
      cell.el.textContent = bit;
      cell.el.className = 'bit-cell raw';
      gsap.set(cell.el, { y: 0 });
    }
  });

  renderSub(progress, fastTick);

  const ratio = cells.length ? solvedCount / cells.length : 0;
  gsap.set(barFill, { scaleX: ratio });
  pctOut.textContent = `${String(Math.round(ratio * 100)).padStart(3, '0')}%`;
  phaseOut.textContent = ratio >= 1 ? 'AUTHENTICATED' : 'DECODING';
}

function advancePhrase() {
  timeBias += PHRASE_SPAN - ((performance.now() / 1000 + timeBias) % PHRASE_SPAN) + 0.15;
}

nextBtn.addEventListener('click', advancePhrase);
headlineEl.addEventListener('click', advancePhrase);

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
