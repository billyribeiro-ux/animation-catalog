/**
 * Live multi-caret edit. Three named carets type into one paragraph at once; the words
 * around them nudge aside and the lines rewrap as each insert grows. When the last insert
 * lands the carets lift away, each author's words keep a soft tint, and the header chips
 * report how many words they added. The whole session is one repeating GSAP timeline, so
 * the page warms up, holds and restarts without kept state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE = 'The keeper wrote one sentence each evening, and the sentence was rarely about the sea.';
const AUTHORS = [
  { id: 'a', name: 'ANA', color: '#c2571f', tint: 'rgba(194, 87, 31, 0.14)', afterWord: 1, text: 'of Point Argon', typeAt: 0.8, typeDur: 0.9 },
  { id: 'b', name: 'BEN', color: '#1e7d5a', tint: 'rgba(30, 125, 90, 0.13)', afterWord: 6, text: 'by lamplight, before the fog arrived,', typeAt: 1.15, typeDur: 1.3 },
  { id: 'c', name: 'CLEO', color: '#2f5cc4', tint: 'rgba(47, 92, 196, 0.13)', afterWord: 10, text: 'with its footnotes intact', typeAt: 1.5, typeDur: 1.0 },
];
const IN_AT = 0.55; // seconds in, the carets and their chips arrive
const INK_AT = 2.45; // seconds in, the original words reach full ink
const LIFT_AT = 2.65; // seconds in, the carets lift away
const FADE_AT = 6.6; // seconds in, the settled page fades before the loop restarts
const FADE = 0.45; // seconds the fade takes
// ---------------------------------------------------------------------------------------------

const body = document.querySelector('[data-body]');
const chipsRow = document.querySelector('[data-chips]');
const actors = [];

(function build() {
  const frag = document.createDocumentFragment();
  BASE.split(' ').forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'w';
    span.textContent = word;
    frag.append(span, document.createTextNode(' '));
    AUTHORS.forEach((author) => {
      if (author.afterWord !== index) return;
      const ins = document.createElement('span');
      ins.className = 'ins';
      ins.style.setProperty('--c', author.color);
      ins.style.setProperty('--tint', author.tint);
      const txt = document.createElement('span');
      txt.className = 'txt';
      const caret = document.createElement('i');
      caret.className = 'caret';
      ins.append(txt, caret);
      frag.append(ins, document.createTextNode(' '));
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.style.setProperty('--c', author.color);
      chip.innerHTML = `<i class="dot"></i>${author.name} <b></b>`;
      chipsRow.appendChild(chip);
      actors.push({ author, ins, txt, caret, chip, count: chip.querySelector('b') });
    });
  });
  body.appendChild(frag);
})();

document.fonts.ready.then(() => {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });

  actors.forEach((actor, index) => {
    tl.fromTo(actor.ins, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power1.out' }, IN_AT + index * 0.12);
    tl.fromTo(actor.chip, { opacity: 0.25 }, { opacity: 1, duration: 0.25, ease: 'power1.out' }, IN_AT + index * 0.12);
    const chars = actor.author.text.length;
    const pen = { n: 0 };
    tl.to(pen, {
      n: chars,
      duration: actor.author.typeDur,
      ease: 'none',
      onUpdate() {
        actor.txt.textContent = actor.author.text.slice(0, Math.round(pen.n));
      },
    }, actor.author.typeAt);
    tl.add(() => {
      actor.ins.classList.add('done');
      actor.count.textContent = `+${actor.author.text.split(' ').length}`;
    }, actor.author.typeAt + actor.author.typeDur + 0.06);
    tl.add(() => { actor.caret.style.animation = 'none'; }, LIFT_AT + index * 0.07);
    tl.to(actor.caret, { y: -9, opacity: 0, duration: 0.3, ease: 'power2.in' }, LIFT_AT + index * 0.07);
  });

  tl.to('.doc-body .w', { opacity: 1, duration: 0.7, ease: 'power1.inOut' }, INK_AT);
  tl.to('.doc-body', { opacity: 0, duration: FADE, ease: 'power1.in' }, FADE_AT);
  tl.to('.chips', { opacity: 0, duration: FADE, ease: 'power1.in' }, FADE_AT);

  const reset = FADE_AT + FADE + 0.05;
  tl.add(() => {
    actors.forEach((actor) => {
      actor.txt.textContent = '';
      actor.count.textContent = '';
      actor.ins.classList.remove('done');
      actor.caret.style.animation = '';
    });
  }, reset);
  tl.set('.doc-body .w', { opacity: 0.38 }, reset + 0.01);
  tl.set('.doc-body', { opacity: 1 }, reset + 0.01);
  tl.set('.chips', { opacity: 1 }, reset + 0.01);
  tl.set('.caret', { y: 0, opacity: 1 }, reset + 0.01);
});
