/**
 * Text reflow: sentence to stacked headline.
 *
 * Each service word is rendered at display scale and measured once to compute exact
 * sentence coordinates (at SENTENCE_SCALE) and stacked headline coordinates (at scale 1).
 * On click, the words fly along curved arcs to their display lines while the commas
 * detach and fall under gravity.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SENTENCE_SCALE = 0.44; // scale of display words when set inline as a sentence
const FLIGHT_DURATION = 1.55; // seconds for each word to arc from sentence to stacked line
const WORD_STAGGER = 0.08; // seconds between successive words launching
const COMMA_FALL_Y = 230; // pixels each comma drops as it detaches
const COMMA_DURATION = 1.35; // seconds for commas to tumble and fade out
const ARC_LIFT = 56; // lateral / vertical curve amplitude during flight
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const words = [...document.querySelectorAll('[data-word]')];
const commas = [...document.querySelectorAll('[data-comma]')];
const sentenceChrome = document.querySelector('[data-sentence-chrome]');
const sentenceFoot = document.querySelector('[data-sentence-foot]');
const noteRows = [...document.querySelectorAll('.note-row')];
const triggerBtn = document.querySelector('[data-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');

let expanded = false;
let activeTimeline = null;
let sentencePos = [];
let commaPos = [];
let stackPos = [];

function computeLayouts() {
  const sentenceY = 224;
  const commaWidth = 14;
  const wordGap = 14;
  let cursorX = 0;

  sentencePos = [];
  commaPos = [];
  stackPos = [];

  // Measure each word at its native display scale (1)
  words.forEach((word, i) => {
    const prevTransform = word.style.transform;
    word.style.transform = 'none';
    const rect = word.getBoundingClientRect();
    word.style.transform = prevTransform;

    const scaledW = rect.width * SENTENCE_SCALE;
    const scaledH = rect.height * SENTENCE_SCALE;

    sentencePos.push({
      x: cursorX,
      y: sentenceY,
      scale: SENTENCE_SCALE,
    });

    cursorX += scaledW;

    if (i < commas.length) {
      commaPos.push({
        x: cursorX + 1,
        y: sentenceY + scaledH * 0.02,
      });
      cursorX += commaWidth + wordGap;
    }

    stackPos.push({
      x: 0,
      y: 26 + i * 112,
      scale: 1,
    });
  });
}

function applyImmediateState(isExpanded) {
  words.forEach((word, i) => {
    const pos = isExpanded ? stackPos[i] : sentencePos[i];
    gsap.set(word, { x: pos.x, y: pos.y, scale: pos.scale, rotation: 0 });
  });
  commas.forEach((comma, i) => {
    const pos = commaPos[i];
    gsap.set(comma, {
      x: pos.x,
      y: isExpanded ? pos.y + COMMA_FALL_Y : pos.y,
      rotation: isExpanded ? 54 : 0,
      opacity: isExpanded ? 0 : 1,
    });
  });
  gsap.set([sentenceChrome, sentenceFoot], {
    opacity: isExpanded ? 0 : 1,
    y: isExpanded ? -14 : 0,
  });
  gsap.set(noteRows, {
    opacity: isExpanded ? 1 : 0,
    x: isExpanded ? 0 : 24,
  });
  btnLabel.textContent = isExpanded ? 'Collapse to sentence' : 'Expand headline';
}

function playToStacked() {
  if (activeTimeline) activeTimeline.kill();
  if (reduced) {
    applyImmediateState(true);
    return;
  }

  const tl = gsap.timeline();
  activeTimeline = tl;

  // Fade out the sentence editorial framing cleanly before words pass through
  tl.to(
    [sentenceChrome, sentenceFoot],
    { opacity: 0, y: -16, duration: 0.42, ease: 'power2.in' },
    0
  );

  // Commas detach, spin, and fall visibly through mid-flight (~1.05s) before vanishing by 1.6s
  commas.forEach((comma, i) => {
    const base = commaPos[i];
    const start = 0.14 + i * 0.09;
    const spin = (i % 2 === 0 ? 1 : -1) * (42 + i * 16);
    const driftX = (i - 1) * 28;

    tl.to(
      comma,
      {
        x: base.x + driftX,
        y: base.y + COMMA_FALL_Y,
        rotation: spin,
        duration: COMMA_DURATION,
        ease: 'power2.in',
      },
      start
    );
    tl.to(
      comma,
      {
        opacity: 0,
        duration: 0.38,
        ease: 'power1.in',
      },
      start + COMMA_DURATION - 0.36
    );
  });

  // Words arc smoothly from sentence slots to stacked display lines
  words.forEach((word, i) => {
    const from = sentencePos[i];
    const to = stackPos[i];
    const start = 0.06 + i * WORD_STAGGER;
    const midX = (from.x + to.x) * 0.5 + (i % 2 === 0 ? ARC_LIFT * 1.4 : -ARC_LIFT * 0.7) + i * 38;
    const midY = (from.y + to.y) * 0.5 + (i < 2 ? -ARC_LIFT * 0.65 : ARC_LIFT * 0.65);
    const tilt = i % 2 === 0 ? -5.5 : 4.5;

    // Keyframed flight: lift & tilt mid-air, then land squarely on the display grid
    tl.to(
      word,
      {
        keyframes: [
          {
            x: midX,
            y: midY,
            scale: (from.scale + to.scale) * 0.52,
            rotation: tilt,
            duration: FLIGHT_DURATION * 0.52,
            ease: 'power2.inOut',
          },
          {
            x: to.x,
            y: to.y,
            scale: to.scale,
            rotation: 0,
            duration: FLIGHT_DURATION * 0.48,
            ease: 'power3.out',
          },
        ],
      },
      start
    );
  });

  // Right-hand discipline notes arrive as the words land
  tl.fromTo(
    noteRows,
    { opacity: 0, x: 26 },
    { opacity: 1, x: 0, duration: 0.42, stagger: 0.06, ease: 'power2.out' },
    1.35
  );

  btnLabel.textContent = 'Collapse to sentence';
}

function playToSentence() {
  if (activeTimeline) activeTimeline.kill();
  if (reduced) {
    applyImmediateState(false);
    return;
  }

  const tl = gsap.timeline();
  activeTimeline = tl;

  tl.to(noteRows, { opacity: 0, x: 20, duration: 0.28, ease: 'power2.in' }, 0);

  words.forEach((word, i) => {
    const to = sentencePos[i];
    tl.to(
      word,
      {
        x: to.x,
        y: to.y,
        scale: to.scale,
        rotation: 0,
        duration: 0.9,
        ease: 'power3.inOut',
      },
      0.08 + i * 0.05
    );
  });

  commas.forEach((comma, i) => {
    const base = commaPos[i];
    tl.fromTo(
      comma,
      { x: base.x, y: base.y - 24, rotation: -12, opacity: 0 },
      { x: base.x, y: base.y, rotation: 0, opacity: 1, duration: 0.45, ease: 'power2.out' },
      0.65 + i * 0.05
    );
  });

  tl.to(
    [sentenceChrome, sentenceFoot],
    { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
    0.7
  );

  btnLabel.textContent = 'Expand headline';
}

document.fonts.ready.then(() => {
  computeLayouts();
  applyImmediateState(false);
});

triggerBtn.addEventListener('click', () => {
  expanded = !expanded;
  if (expanded) {
    playToStacked();
  } else {
    playToSentence();
  }
});

window.addEventListener('resize', () => {
  if (activeTimeline) activeTimeline.kill();
  computeLayouts();
  applyImmediateState(expanded);
});
