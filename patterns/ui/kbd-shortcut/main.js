/**
 * Keyboard shortcut hint keys press down in sequence.
 * Cycles through multi-key chords, compressing each keycap in order with tactile depth
 * before highlighting the triggered command preview.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_DEPTH = 8; // px a keycap travels downward when pressed
const PRESS_DURATION = 0.16; // seconds for a single keycap to depress
const KEY_STAGGER = 0.24; // seconds between consecutive keys in a chord
const HOLD_DURATION = 0.42; // seconds the full chord stays depressed
const PAUSE_BETWEEN = 0.35; // seconds before advancing to the next chord
const CHORDS = [
  {
    label: '⌘ + K',
    title: 'Command Palette',
    desc: 'Searching 412 workspace symbols and actions',
    badge: 'Palette Open',
    keys: [
      { glyph: '⌘', name: 'Cmd' },
      { glyph: 'K', name: 'Key K' },
    ],
  },
  {
    label: '⇧ + ⌥ + F',
    title: 'Format Document',
    desc: 'Formatted 184 lines and sorted 6 imports',
    badge: 'Formatted',
    keys: [
      { glyph: '⇧', name: 'Shift' },
      { glyph: '⌥', name: 'Option' },
      { glyph: 'F', name: 'Key F' },
    ],
  },
  {
    label: '⌘ + ⇧ + I',
    title: 'Toggle Inspector',
    desc: 'Overlaying 12-column grid and spacing tokens',
    badge: 'Inspector On',
    keys: [
      { glyph: '⌘', name: 'Cmd' },
      { glyph: '⇧', name: 'Shift' },
      { glyph: 'I', name: 'Key I' },
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-keys-stage]');
const statusEl = document.querySelector('[data-status]');
const outTitle = document.querySelector('[data-out-title]');
const outDesc = document.querySelector('[data-out-desc]');
const outBadge = document.querySelector('[data-out-badge]');
const outputCard = document.querySelector('[data-output]');
const rows = [...document.querySelectorAll('[data-row]')];

let chordIndex = 0;

function renderChord(chord) {
  stage.innerHTML = '';
  const caps = [];
  chord.keys.forEach((k, i) => {
    if (i > 0) {
      const plus = document.createElement('span');
      plus.className = 'plus';
      plus.textContent = '+';
      stage.appendChild(plus);
    }
    const wrap = document.createElement('div');
    wrap.className = 'keycap-wrap';
    wrap.innerHTML = `
      <div class="keycap-base"></div>
      <div class="keycap">
        <span class="key-glyph">${k.glyph}</span>
        <span class="key-label">${k.name}</span>
      </div>
    `;
    stage.appendChild(wrap);
    caps.push(wrap.querySelector('.keycap'));
  });
  return caps;
}

function playChord(index) {
  const chord = CHORDS[index % CHORDS.length];
  statusEl.textContent = chord.label;
  outTitle.textContent = chord.title;
  outDesc.textContent = chord.desc;
  outBadge.textContent = 'Waiting';
  rows.forEach((row, i) => row.classList.toggle('is-active', i === index % CHORDS.length));

  const caps = renderChord(chord);
  const tl = gsap.timeline({
    onComplete: () => {
      chordIndex = (index + 1) % CHORDS.length;
      gsap.delayedCall(PAUSE_BETWEEN, () => playChord(chordIndex));
    },
  });

  caps.forEach((cap, i) => {
    const startAt = i * KEY_STAGGER;
    tl.to(
      cap,
      {
        y: PRESS_DEPTH,
        scale: 0.97,
        duration: PRESS_DURATION,
        ease: 'power2.in',
        onStart: () => cap.classList.add('is-pressed'),
      },
      startAt
    );
  });

  const allPressedAt = (caps.length - 1) * KEY_STAGGER + PRESS_DURATION;
  tl.call(
    () => {
      outBadge.textContent = chord.badge;
      gsap.fromTo(
        outputCard,
        { borderColor: 'rgba(245, 158, 11, 0.7)', scale: 0.985 },
        { borderColor: 'rgba(255, 255, 255, 0.08)', scale: 1, duration: 0.4, ease: 'power2.out' }
      );
    },
    null,
    allPressedAt
  );

  const releaseAt = allPressedAt + HOLD_DURATION;
  tl.to(
    caps,
    {
      y: 0,
      scale: 1,
      duration: 0.22,
      stagger: 0.05,
      ease: 'back.out(2)',
      onStart: () => caps.forEach((c) => c.classList.remove('is-pressed')),
    },
    releaseAt
  );
}

playChord(0);
