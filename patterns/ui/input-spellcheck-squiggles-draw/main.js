/**
 * Live spellcheck squiggles, drawn while a word is typed.
 *
 * A transparent-text <textarea> sits over a mirrored backdrop that renders the same
 * characters with real per-word styling. A word is flagged the moment its typed fragment
 * can no longer complete to any dictionary word: from then on the word tints vermilion
 * and a wavy underline extends beneath it with every keystroke. Once the word is complete
 * — a boundary follows it, or the typist pauses — a suggestion chip pops beneath it, found
 * with a bounded Damerau-Levenshtein search over the same dictionary. Nothing is timed to
 * a clock: every mark is derived from the field's own value, so the drawing always agrees
 * with the text.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLAG_DEBOUNCE = 280; // ms of typing pause that marks a trailing word complete
const SUGGEST_LIMIT = 2; // largest edit distance offered as a suggestion
// ---------------------------------------------------------------------------------------------

const DICTIONARY = `a about after again all also an and any are around as at away back be
because been before being below best better between bit both but call came can come could
day days dear did do does done down due during each early else end even ever every few find
first for from get give go good got had has have hello help here hi him his hope how i if in
into is it its just keep kind know last late later least leave left let like line little long
look lot made make many may me mean might mind more morning most much must my near need new
news next no not now number of off on once one only open or other our out over own part per
place please put quick quite really regard regards right room say school see seem seen send
sent set she should side since so some sorry still such sure take talk team tell than that
the their them then there these they thing things think this those thought three through time
times to today together too took touch track true try two under until up upon us use very
view visit wait want was week well went were what when where which while who why will with
within without work would write written wrote year yes yet you your
invoice invoices studio tomorrow mail email message draft reply thread letter note
attached file page check checked clear close opened order box list name date`
  .trim()
  .split(/\s+/);
const DICT = new Set(DICTIONARY);

const field = document.querySelector('.compose-input');
const mirror = document.querySelector('.compose-mirror');
const wordsEl = document.querySelector('[data-words]');
const flaggedEl = document.querySelector('[data-flagged]');

let shownChips = new Set(); // words that already have a chip on screen (no re-pop)
let trailReady = false; // a pause has marked the trailing word complete
let trailTimer = 0;

const escapeHTML = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Split the value into word runs, runs of whitespace and runs of other marks.
function tokenize(text) {
  const tokens = [];
  const re = /[A-Za-z][A-Za-z'’-]*|\s+|[^\sA-Za-z]+/g;
  let m;
  while ((m = re.exec(text))) {
    const t = m[0];
    const kind = /^[A-Za-z]/.test(t) ? 'word' : /^\s+$/.test(t) ? 'space' : 'other';
    tokens.push({ text: t, kind });
  }
  return tokens;
}

// True when no dictionary word can still be completed from this fragment.
function canComplete(s) {
  for (let i = 0; i < DICTIONARY.length; i++) {
    const d = DICTIONARY[i];
    if (d.length > s.length && d.charCodeAt(0) === s.charCodeAt(0) && d.startsWith(s)) {
      return true;
    }
  }
  return false;
}

// Damerau-Levenshtein distance, cut short once it passes `limit`.
function editDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const al = a.length;
  const bl = b.length;
  let prev2 = null;
  let prev = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > limit) return limit + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[bl];
}

function suggestFor(s) {
  let best = null;
  let bestD = SUGGEST_LIMIT + 1;
  for (const d of DICTIONARY) {
    if (Math.abs(d.length - s.length) > SUGGEST_LIMIT) continue;
    const dist = editDistance(s, d, SUGGEST_LIMIT);
    if (
      dist <= SUGGEST_LIMIT &&
      (dist < bestD ||
        (dist === bestD && best && Math.abs(d.length - s.length) < Math.abs(best.length - s.length)))
    ) {
      bestD = dist;
      best = d;
    }
  }
  return best;
}

function render() {
  const tokens = tokenize(field.value);
  let html = '';
  let wordCount = 0;
  const flagged = [];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind !== 'word') {
      html += escapeHTML(t.text);
      continue;
    }
    wordCount++;
    const lower = t.text.toLowerCase();
    const isFlagged = lower.length >= 2 && !DICT.has(lower) && !canComplete(lower);
    if (!isFlagged) {
      html += `<span class="w">${escapeHTML(t.text)}</span>`;
      continue;
    }
    const atEnd = i === tokens.length - 1;
    const complete = !atEnd || trailReady;
    flagged.push({ index: flagged.length, lower, complete });
    html += `<span class="w flagged" data-fi="${flagged.length - 1}">${escapeHTML(
      t.text,
    )}<span class="sq"></span></span>`;
  }

  mirror.innerHTML = html + '<span class="ct"></span>';

  // Rects of every word and the caret, so a chip can be steered clear of the writing.
  const wordRects = [...mirror.querySelectorAll('.w, .ct')].map((s) => ({
    l: s.offsetLeft,
    t: s.offsetTop,
    r: s.offsetLeft + s.offsetWidth,
    b: s.offsetTop + s.offsetHeight,
  }));

  // One chip per completed flagged word, popped beneath the word itself.
  const keys = new Set();
  for (const f of flagged) {
    if (!f.complete) continue;
    keys.add(f.lower);
    const span = mirror.querySelector(`[data-fi="${f.index}"]`);
    const sug = suggestFor(f.lower);
    if (!span || !sug) continue;
    const chip = document.createElement('span');
    chip.className = 'chip' + (shownChips.has(f.lower) ? '' : ' enter');
    chip.innerHTML = `<i></i>${escapeHTML(sug)}<kbd>tab</kbd>`;
    chip.style.left = '0px';
    chip.style.top = '0px';
    mirror.appendChild(chip);
    const top = span.offsetTop + span.offsetHeight + 12;
    const wide = chip.offsetWidth;
    const high = chip.offsetHeight;
    const maxLeft = mirror.clientWidth - wide - 4;
    let left = span.offsetLeft;
    // Steer the chip right past any word or caret it would cover (a chip beneath an
    // upper line must not blot the line under it).
    for (let guard = 0; guard < 24; guard++) {
      const hit = wordRects.find(
        (rc) => left < rc.r + 6 && left + wide > rc.l - 6 && top < rc.b + 6 && top + high > rc.t - 6,
      );
      if (!hit) break;
      left = hit.r + 14;
      if (left > maxLeft) {
        left = maxLeft;
        break;
      }
    }
    chip.style.left = `${Math.max(4, Math.min(left, Math.max(4, maxLeft)))}px`;
    chip.style.top = `${top}px`;
    if (chip.classList.contains('enter')) {
      requestAnimationFrame(() => requestAnimationFrame(() => chip.classList.remove('enter')));
    }
  }
  shownChips = keys;

  wordsEl.textContent = String(wordCount);
  flaggedEl.textContent = String(flagged.length);
}

function onInput() {
  trailReady = false;
  clearTimeout(trailTimer);
  // A trailing flagged word gets its chip once the typist pauses.
  const tokens = tokenize(field.value);
  const last = tokens[tokens.length - 1];
  if (last && last.kind === 'word') {
    const lower = last.text.toLowerCase();
    if (lower.length >= 2 && !DICT.has(lower) && !canComplete(lower)) {
      trailTimer = setTimeout(() => {
        trailReady = true;
        render();
      }, FLAG_DEBOUNCE);
    }
  }
  render();
}

field.addEventListener('input', onInput);
field.addEventListener('scroll', () => {
  mirror.scrollTop = field.scrollTop;
});

// The drawn caret stands in for the textarea's own (hidden) one: it is always at the end of
// the typed text, and it shows only while the field has focus.
const composeBox = document.querySelector('.compose-text');
field.addEventListener('focus', () => composeBox.classList.add('focused'));
field.addEventListener('blur', () => composeBox.classList.remove('focused'));
// Focused from the first paint, so the empty still already shows the caret and the focus border.
field.focus();

window.addEventListener('resize', render);
document.fonts.ready.then(render);
render();
