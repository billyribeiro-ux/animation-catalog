/**
 * Morse rail caption sync: optical Morse pulses along a top rail synchronize with
 * a character-by-character caption reveal driven by a deterministic loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'BEACON SIGNAL LOCKED';
const UNIT_SEC = 0.085; // duration of a single Morse dot unit in seconds
const HOLD_SEC = 1.4; // seconds the fully decoded caption holds before looping
// ---------------------------------------------------------------------------------------------

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

const railEl = document.querySelector('[data-rail]');
const captionEl = document.querySelector('[data-caption]');
const lampEl = document.querySelector('[data-lamp]');
const codeEl = document.querySelector('[data-code]');
const countEl = document.querySelector('[data-count]');

const chars = [...MESSAGE];
const charNodes = chars.map((ch) => {
  const span = document.createElement('span');
  span.className = 'char';
  span.textContent = ch === ' ' ? '\u00A0' : ch;
  captionEl.appendChild(span);
  return span;
});

// Compile timeline of pulses and character reveal timestamps.
const pulses = [];
const charEnd = [];
let t = 0;

chars.forEach((ch, ci) => {
  const seq = MORSE[ch];
  if (!seq) {
    t += UNIT_SEC * 2;
    charEnd[ci] = t;
    return;
  }
  for (let i = 0; i < seq.length; i++) {
    const sym = seq[i];
    const dur = sym === '-' ? UNIT_SEC * 2.4 : UNIT_SEC;
    const node = document.createElement('span');
    node.className = `pulse ${sym === '-' ? 'dash' : 'dot'}`;
    railEl.appendChild(node);
    pulses.push({ start: t, end: t + dur, sym, charIndex: ci, seq, node });
    t += dur + UNIT_SEC * 0.65;
  }
  charEnd[ci] = t;
  t += UNIT_SEC * 0.9;
});

const TOTAL = t + HOLD_SEC;

function render(now) {
  const clock = (now * 0.001 + 0.35) % TOTAL;
  let activePulse = null;
  let revealed = 0;

  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i];
    const isAct = clock >= p.start && clock < p.end;
    const isDone = clock >= p.end;
    p.node.classList.toggle('is-active', isAct);
    p.node.classList.toggle('is-done', isDone);
    if (isAct) activePulse = p;
  }

  for (let i = 0; i < charNodes.length; i++) {
    const isCurrent = activePulse && activePulse.charIndex === i;
    const isRev = clock >= charEnd[i] || isCurrent;
    if (clock >= charEnd[i]) revealed++;
    charNodes[i].classList.toggle('is-revealed', isRev);
    charNodes[i].classList.toggle('is-current', Boolean(isCurrent));
  }

  lampEl.classList.toggle('is-lit', Boolean(activePulse));
  codeEl.textContent = activePulse ? activePulse.seq.replace(/\./g, '· ').replace(/-/g, '− ').trim() : 'IDLE';
  countEl.textContent = `${String(revealed).padStart(2, '0')} / ${String(chars.length).padStart(2, '0')}`;

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
