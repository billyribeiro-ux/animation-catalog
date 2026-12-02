/**
 * RPG dialogue box typing character by character with a bouncing page indicator.
 *
 * Each page is pre-split into static character spans with keyword classes so toggling
 * visibility reveals letters without layout reflow or mid-word line-wrap jumps. When a page
 * finishes typing, the inline typing caret clears and the golden bottom-right page indicator
 * lights up and bounces until the next page begins. Clicking the box or pressing Space/Enter
 * fast-forwards or advances pages immediately.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAGES = [
  {
    speaker: 'ELDER MARROW',
    role: 'ARCHIVIST',
    sigil: 'M',
    badge: 'LVL 42',
    accent: '#f4c86a',
    portrait: 'marrow',
    tokens: [
      { text: 'The lanterns along ' },
      { text: 'Ashenford Bridge', cls: 'kw-gold' },
      { text: ' have not burned silver in seventy years.' },
    ],
  },
  {
    speaker: 'WARDEN VEYA',
    role: 'PATHFINDER',
    sigil: 'V',
    badge: 'LVL 38',
    accent: '#7ee0cf',
    portrait: 'veya',
    tokens: [
      { text: 'Then the ' },
      { text: 'Sunken Bell', cls: 'kw-teal' },
      { text: ' has rung beneath the valley. Pack your compass — we cross before moonrise.' },
    ],
  },
  {
    speaker: 'ELDER MARROW',
    role: 'ARCHIVIST',
    sigil: 'M',
    badge: 'LVL 42',
    accent: '#f4c86a',
    portrait: 'marrow',
    tokens: [
      { text: 'Take the ' },
      { text: 'Brass Astrolabe', cls: 'kw-gold' },
      { text: ' from my satchel. It answers only to steady hands in the fog.' },
    ],
  },
];
const CHARS_PER_SEC = 48; // typing cadence in characters per second
const PAGE_HOLD = 0.95; // seconds a finished page shows its bouncing indicator before turning
const START_OFFSET = 0.5; // seconds into page 1 on load so frame 1 is mid-sentence
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const speechEl = document.querySelector('[data-speech]');
const speakerNameEl = document.querySelector('[data-speaker-name]');
const speakerRoleEl = document.querySelector('[data-speaker-role]');
const speakerDotEl = document.querySelector('[data-speaker-dot]');
const portraitImgs = [...document.querySelectorAll('[data-portrait]')];
const sigilEl = document.querySelector('[data-sigil]');
const badgeEl = document.querySelector('[data-badge]');
const pipsRoot = document.querySelector('[data-pips]');
const pageLabelEl = document.querySelector('[data-page-label]');
const nextIndicator = document.querySelector('[data-next-indicator]');
const nextLabelEl = document.querySelector('[data-next-label]');
const arrowEl = document.querySelector('[data-arrow]');
const motesRoot = document.querySelector('[data-motes]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const schedule = [];
let cursor = 0;
PAGES.forEach((page, index) => {
  const fullLength = page.tokens.reduce((sum, token) => sum + token.text.length, 0);
  const typeDuration = fullLength / CHARS_PER_SEC;
  const start = cursor;
  const typeEnd = start + typeDuration;
  const end = typeEnd + PAGE_HOLD;
  schedule.push({ ...page, index, fullLength, start, typeEnd, end });
  cursor = end;
});
const LOOP_DURATION = cursor;

const pipEls = schedule.map(() => {
  const pip = document.createElement('span');
  pip.className = 'pip';
  pip.dataset.state = 'upcoming';
  pipsRoot.appendChild(pip);
  return pip;
});

const MOTE_SEEDS = [
  [20, 32, 0.9],
  [36, 44, 1.15],
  [54, 24, 0.75],
  [72, 37, 1.05],
  [84, 50, 0.85],
];
const moteEls = MOTE_SEEDS.map(([left, top, speed]) => {
  const el = document.createElement('span');
  el.className = 'mote';
  el.style.left = `${left}%`;
  el.style.top = `${top}%`;
  motesRoot.appendChild(el);
  return { el, speed, phase: left * 0.13 };
});

let elapsed = START_OFFSET;
let lastTick = performance.now();
let renderedPage = -1;
let renderedChars = 0;
let charSpans = [];
let caretIndex = -1;
let bounceTween = null;

function setBounce(active) {
  if (active && !bounceTween && !reduced) {
    bounceTween = gsap.to(arrowEl, {
      y: 4,
      duration: 0.36,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  } else if (!active && bounceTween) {
    bounceTween.kill();
    bounceTween = null;
    gsap.set(arrowEl, { y: 0 });
  }
}

function mountPage(page) {
  const fragment = document.createDocumentFragment();
  charSpans = [];
  for (let i = 0; i < page.tokens.length; i++) {
    const token = page.tokens[i];
    const holder = token.cls ? document.createElement('span') : fragment;
    if (token.cls) holder.className = token.cls;
    for (let c = 0; c < token.text.length; c++) {
      const ch = document.createElement('span');
      ch.className = 'ch';
      ch.textContent = token.text[c];
      holder.appendChild(ch);
      charSpans.push(ch);
    }
    if (token.cls) fragment.appendChild(holder);
  }
  speechEl.replaceChildren(fragment);
  renderedChars = 0;
  caretIndex = -1;

  speakerNameEl.textContent = page.speaker;
  speakerRoleEl.textContent = page.role;
  speakerDotEl.style.background = page.accent;
  sigilEl.textContent = page.sigil;
  sigilEl.style.borderColor = page.accent;
  sigilEl.style.color = page.accent;
  badgeEl.textContent = page.badge;
  pageLabelEl.textContent = `PAGE ${page.index + 1} / ${schedule.length}`;

  portraitImgs.forEach((img) => {
    img.dataset.active = String(img.dataset.portrait === page.portrait);
  });

  pipEls.forEach((pip, i) => {
    pip.dataset.state = i < page.index ? 'done' : i === page.index ? 'active' : 'upcoming';
  });
}

function findPage(sec) {
  for (let i = 0; i < schedule.length; i++) {
    if (sec < schedule[i].end) return schedule[i];
  }
  return schedule[0];
}

function sync(sec) {
  const page = findPage(sec);
  if (page.index !== renderedPage) {
    renderedPage = page.index;
    mountPage(page);
  }

  const finished = sec >= page.typeEnd;
  const targetChars = finished
    ? page.fullLength
    : Math.min(page.fullLength, Math.max(1, Math.floor((sec - page.start) * CHARS_PER_SEC)));

  if (targetChars > renderedChars) {
    for (let i = renderedChars; i < targetChars; i++) {
      charSpans[i].classList.add('on');
    }
    renderedChars = targetChars;
  } else if (targetChars < renderedChars) {
    for (let i = targetChars; i < renderedChars; i++) {
      charSpans[i].classList.remove('on');
    }
    renderedChars = targetChars;
  }

  const nextCaret = finished ? -1 : renderedChars - 1;
  if (nextCaret !== caretIndex) {
    if (caretIndex >= 0 && charSpans[caretIndex]) {
      charSpans[caretIndex].classList.remove('caret-at');
    }
    caretIndex = nextCaret;
    if (caretIndex >= 0 && charSpans[caretIndex]) {
      charSpans[caretIndex].classList.add('caret-at');
    }
  }

  nextIndicator.dataset.ready = String(finished);
  nextLabelEl.textContent = finished
    ? page.index === schedule.length - 1
      ? 'REPLAY'
      : 'NEXT PAGE'
    : 'TYPING';
  setBounce(finished);

  if (!reduced) {
    for (let i = 0; i < moteEls.length; i++) {
      const m = moteEls[i];
      const dx = Math.sin(sec * 0.7 * m.speed + m.phase) * 12;
      const dy = Math.cos(sec * 0.9 * m.speed + m.phase) * 9;
      m.el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
  }
}

function advanceAction() {
  const page = findPage(elapsed);
  if (elapsed < page.typeEnd) {
    elapsed = page.typeEnd + 0.02;
  } else {
    const nextIndex = (page.index + 1) % schedule.length;
    elapsed = schedule[nextIndex].start + 0.02;
  }
  lastTick = performance.now();
  sync(elapsed);
}

box.addEventListener('click', advanceAction);
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    advanceAction();
  }
});

sync(elapsed);

function frame(now) {
  const dt = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  elapsed = (elapsed + dt) % LOOP_DURATION;
  sync(elapsed);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
