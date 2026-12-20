/**
 * Column flow with jump lines. The story is laid out in three balanced CSS columns from
 * the first paint; its words start at opacity 0 and ink in one after another, so the rag
 * travels down column one, then two, then three, and each column foot earns its jump line
 * as the flow passes it. One repeating timeline drives the whole pour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STORY = [
  'There is a weight at which paper stops being a surface and becomes a place. Hold a sheet of cotton rag in one hand and you can feel the calendar in it: the vat, the press, the drying loft, a trade that has never once been in a hurry. Machine paper wants to disappear the moment it has been read. Rag paper wants to be kept, and it asks the reader to keep it, one carefully sewn section at a time.',
  'Ink behaves the same way. On coated stock it sits like a visitor, waiting for the light to change so that it can leave. On a dampened sheet of letterpress it bites, and what it writes, it means. The old printers knew this. They chose their stocks the way a mason chooses stone: by how the surface takes the tool, and by how long the mark is going to last once the job has left the shop.',
  'So the quiet weight of paper is not nostalgia, and it is not an argument against the screen. It is an argument about time. A page that expects to be kept is made differently, set differently and read differently, and the reader feels that expectation in the hands before the eyes arrive at the first line. The sheet is the first sentence of every book, and it is doing more work than we think.',
];
const POUR_AT = 0.35; // seconds in, the first word lands
const POUR = 2.9; // seconds the whole story takes to pour
const FADE_AT = 6.9; // seconds in, the fed page fades before the loop restarts
const FADE = 0.45; // seconds the fade takes
// ---------------------------------------------------------------------------------------------

const flow = document.querySelector('[data-flow]');
const jumps = [...document.querySelectorAll('[data-jump]')];
const spans = [];

(function build() {
  STORY.forEach((para, pIndex) => {
    const block = document.createElement('p');
    block.className = 'p';
    para.split(' ').forEach((word, wIndex) => {
      if (pIndex === 0 && wIndex === 0) {
        const cap = document.createElement('span');
        cap.className = 'dropcap';
        cap.textContent = word.charAt(0);
        const rest = document.createElement('span');
        rest.className = 'wd';
        rest.textContent = word.slice(1);
        block.append(cap, rest);
        spans.push(rest);
      } else {
        const span = document.createElement('span');
        span.className = 'wd';
        span.textContent = word;
        block.appendChild(span);
        spans.push(span);
      }
      block.appendChild(document.createTextNode(' '));
    });
    flow.appendChild(block);
  });
})();

document.fonts.ready.then(() => {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });
  const pen = { n: 0 };
  let shown = 0;

  tl.to(pen, {
    n: spans.length,
    duration: POUR,
    ease: 'none',
    onUpdate() {
      const target = Math.min(spans.length, Math.round(pen.n));
      while (shown < target) spans[shown++].classList.add('on');
    },
  }, POUR_AT);

  const col = POUR / 3;
  tl.fromTo(jumps[0], { opacity: 0 }, { opacity: 1, duration: 0.25 }, POUR_AT + col - 0.06);
  tl.fromTo(jumps[1], { opacity: 0 }, { opacity: 1, duration: 0.25 }, POUR_AT + 2 * col - 0.06);
  tl.fromTo(jumps[2], { opacity: 0 }, { opacity: 1, duration: 0.3 }, POUR_AT + POUR - 0.05);

  tl.to(flow, { opacity: 0, duration: FADE, ease: 'power1.in' }, FADE_AT);
  tl.to('.jumps', { opacity: 0, duration: FADE, ease: 'power1.in' }, FADE_AT);

  const reset = FADE_AT + FADE + 0.05;
  tl.add(() => {
    spans.forEach((span) => span.classList.remove('on'));
    shown = 0;
  }, reset);
  tl.set(flow, { opacity: 1 }, reset + 0.01);
  tl.set('.jumps', { opacity: 1 }, reset + 0.01);
});
