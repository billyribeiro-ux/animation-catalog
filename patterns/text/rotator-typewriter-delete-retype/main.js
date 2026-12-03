/**
 * Typewriter rotator. A word is typed character by character, held while the caret blinks,
 * deleted faster than it was typed, and replaced by the next word. The loop is a plain
 * async chain of timeouts; the caret goes solid while keys are "down" and blinks at rest,
 * which is what keeps the line alive between words.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TYPE_MS = 72; // milliseconds between typed characters
const DELETE_MS = 32; // milliseconds between deleted characters
const HOLD_MS = 600; // milliseconds the finished word rests before deleting
const GAP_MS = 300; // milliseconds of empty caret before the next word starts
const WORDS = ['novels.', 'essays.', 'letters.', 'obituaries.', 'speeches.'];
// ---------------------------------------------------------------------------------------------

const typed = document.querySelector('[data-typed]');
const caret = document.querySelector('[data-caret]');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run() {
  let index = 0;
  for (;;) {
    const word = WORDS[index % WORDS.length];
    caret.classList.add('busy');
    for (let end = 1; end <= word.length; end++) {
      typed.textContent = word.slice(0, end);
      await sleep(TYPE_MS);
    }
    caret.classList.remove('busy');
    await sleep(HOLD_MS);
    caret.classList.add('busy');
    for (let end = word.length; end >= 0; end--) {
      typed.textContent = word.slice(0, end);
      await sleep(DELETE_MS);
    }
    caret.classList.remove('busy');
    await sleep(GAP_MS);
    index++;
  }
}

run();
