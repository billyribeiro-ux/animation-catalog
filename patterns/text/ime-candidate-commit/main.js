/**
 * A pinyin input method over a plain text field. Typed letters are kept as a composition
 * string and shown underlined in the input; a candidate bar is derived from a small pinyin
 * syllable table; a digit commits that candidate — the latin dissolves out while the hanzi
 * stamps in. The page opens mid-composition on the letter "n", as if the typist had just
 * begun.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHORD = 'nihao1'; // key sequence the hint strip lights up as it is typed
const SEED = 'n'; // composition already on the field when the page opens
const CAND_COUNT = 5; // rows shown in the candidate bar
const FLASH_MS = 340; // how long the chosen row flashes before the bar closes
const COMMIT_MS = 620; // lifetime of the stamp and dissolve overlays
const MAX_LETTERS = 12; // composition length cap
const SYLLABLES = {
  ni: ['你', '尼', '倪', '呢', '逆'],
  hao: ['好', '号', '浩', '皓', '毫'],
  wo: ['我', '沃', '窝'],
  ai: ['爱', '艾', '矮'],
  shi: ['是', '时', '十', '诗', '石'],
  de: ['的', '得', '地', '德'],
  ma: ['吗', '妈', '麻', '马', '码'],
  zai: ['在', '再', '载'],
  jian: ['见', '建', '间', '件'],
  tian: ['天', '田', '添'],
  le: ['了', '乐'],
};
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const fieldrow = document.querySelector('[data-fieldrow]');
const candBar = document.querySelector('[data-candidates]');
const statusEl = document.querySelector('[data-status]');
const keysEl = document.querySelector('[data-keys]');

const KEYS = Object.keys(SYLLABLES).sort((a, b) => b.length - a.length);
let committed = '';
let letters = SEED;
let typedCount = SEED.length;
let currentCandidates = [];
let overlays = [];

// keycap strip along the bottom
const chordEls = [];
[...CHORD].forEach((ch) => {
  const k = document.createElement('span');
  k.className = 'key';
  k.textContent = ch;
  keysEl.appendChild(k);
  chordEls.push(k);
});

// greedy longest-match over the syllable table; a stub that starts a known syllable is kept
// as a partial with a guess, so "nih" still offers 你… 尼…
function parsePinyin(str) {
  const tokens = [];
  let i = 0;
  while (i < str.length) {
    let hit = null;
    for (const k of KEYS) {
      if (str.startsWith(k, i)) {
        hit = k;
        break;
      }
    }
    if (hit) {
      tokens.push({ full: true, key: hit });
      i += hit.length;
      continue;
    }
    let j = i + 1;
    while (j < str.length && !KEYS.some((k) => str.startsWith(k, j))) j++;
    const guess = KEYS.filter((k) => k[0] === str[i]).sort((a, b) => b.length - a.length)[0] || null;
    tokens.push({ full: false, guess });
    i = j;
  }
  return tokens;
}

function candidatesFor(tokens) {
  const fulls = tokens.filter((t) => t.full).map((t) => SYLLABLES[t.key]);
  const partials = tokens.filter((t) => !t.full).map((t) => (t.guess ? SYLLABLES[t.guess] : null));
  if (!fulls.length && partials.every((p) => !p)) return [];
  const rows = [];
  for (let i = 0; i < CAND_COUNT; i++) {
    let w = '';
    fulls.forEach((set) => {
      w += set[i % set.length];
    });
    partials.forEach((set) => {
      w += set ? set[i % set.length] : '·';
    });
    if (partials.length) w += '…';
    rows.push(w);
  }
  return rows;
}

function render() {
  field.value = committed + letters;
  field.classList.toggle('composing', letters.length > 0);
  currentCandidates = letters ? candidatesFor(parsePinyin(letters)) : [];
  if (currentCandidates.length) {
    candBar.innerHTML = '';
    currentCandidates.forEach((w, i) => {
      const row = document.createElement('div');
      row.className = 'row' + (i === 0 ? ' active' : '');
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      row.appendChild(num);
      const shown = w.replace(/…$/, '');
      row.appendChild(document.createTextNode(shown));
      if (shown !== w) {
        const ell = document.createElement('span');
        ell.className = 'ell';
        ell.textContent = '…';
        row.appendChild(ell);
      }
      candBar.appendChild(row);
    });
    candBar.hidden = false;
  } else {
    candBar.hidden = true;
  }
  chordEls.forEach((el, i) => el.classList.toggle('lit', i < typedCount));
  if (committed && !letters) statusEl.innerHTML = `committed · <b>${committed}</b>`;
  else if (letters) statusEl.textContent = `composing · ${letters} · ${currentCandidates.length} candidate${currentCandidates.length === 1 ? '' : 's'}`;
  else statusEl.textContent = 'field clear · nothing composed';
}

function commit(pick) {
  if (!letters || !currentCandidates.length) return;
  const index = Math.min(Math.max(1, pick), currentCandidates.length) - 1;
  const word = currentCandidates[index].replace(/…$/, '');
  const row = candBar.children[index];
  if (row) row.classList.add('flash');

  const fieldRect = field.getBoundingClientRect();
  const rowRect = fieldrow.getBoundingClientRect();
  const fontSize = Math.max(12, parseFloat(getComputedStyle(field).fontSize));
  const left = Math.max(0, fieldRect.left - rowRect.left + 2);
  const top = Math.max(0, fieldRect.top - rowRect.top + fieldRect.height / 2 - fontSize * 0.5);

  const dissolve = document.createElement('div');
  dissolve.className = 'dissolve';
  dissolve.textContent = letters;
  const stamp = document.createElement('div');
  stamp.className = 'stamp';
  stamp.textContent = word;
  [dissolve, stamp].forEach((el) => {
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.fontSize = `${fontSize}px`;
    fieldrow.appendChild(el);
    overlays.push(el);
  });

  field.classList.add('ghost');
  committed += word;
  letters = '';
  window.setTimeout(() => {
    field.classList.remove('ghost');
    render();
  }, FLASH_MS);
  window.setTimeout(() => {
    overlays.forEach((el) => el.remove());
    overlays = [];
  }, COMMIT_MS);
}

field.addEventListener('input', () => {
  const done = committed + letters;
  const delta = field.value.startsWith(done) ? field.value.slice(done.length) : field.value;
  for (const ch of delta) {
    if (/[a-z]/i.test(ch) && letters.length < MAX_LETTERS) letters += ch.toLowerCase();
    else if (/[1-9]/.test(ch)) commit(Number(ch));
  }
  typedCount = Math.min(CHORD.length, typedCount + delta.length);
  if (!letters) typedCount = Math.min(typedCount, committed ? CHORD.length : 0);
  render();
});

field.addEventListener('keydown', (event) => {
  if (event.key === 'Backspace') {
    event.preventDefault();
    if (letters) letters = letters.slice(0, -1);
    else committed = committed.slice(0, Math.max(0, committed.length - 1));
    typedCount = Math.max(0, typedCount - 1);
    render();
  } else if (event.key === 'Enter') {
    commit(1);
  }
});

render();
