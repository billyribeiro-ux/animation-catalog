/**
 * Alphabet index rail that jumps to letter sections and highlights on arrival.
 *
 * ScrollTrigger tracks which letter group occupies the reading band and glides a pill indicator
 * plus a magnified letter loupe along the fixed A–Z rail. Clicking any populated letter jumps
 * smoothly to that section and sweeps a highlight pulse across its header and directory cards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const INDICATOR_DURATION = 0.28; // seconds for the rail pill and loupe to glide to the active letter
const HIGHLIGHT_DURATION = 0.72; // seconds for the arrival highlight pulse after jumping
const JUMP_OFFSET = 28; // px top margin when jumping to a letter section
const FOCUS_FRACTION = 0.34; // viewport fraction that determines the active letter group
// ---------------------------------------------------------------------------------------------

const DIRECTORY = [
  ['A', 'Foundries A', [
    ['Aether Type', 'Variable sans & optical display families', 'Zurich', '2019'],
    ['Alba Press', 'Editorial serifs cut for long-form print', 'Edinburgh', '2016'],
    ['Atelier Nord', 'Modular geometric grotesks & signage', 'Oslo', '2021'],
  ]],
  ['C', 'Foundries C', [
    ['Cadence Foundry', 'Monospaced code & terminal typefaces', 'Berlin', '2020'],
    ['Cairn Lettering', 'Stone-cut display & book titling', 'Glasgow', '2014'],
    ['Chroma Type', 'Chromatic layered & kinetic display fonts', 'Amsterdam', '2022'],
  ]],
  ['E', 'Foundries E', [
    ['Echelon Studio', 'High-contrast contemporary Didone revivals', 'Paris', '2017'],
    ['Elms & Co.', 'Editorial newsprint & micro-point text', 'London', '2015'],
    ['Equinox Type', 'Bilingual Latin & Cyrillic system families', 'Vienna', '2021'],
  ]],
  ['G', 'Foundries G', [
    ['Galleon Type', 'Maritime cartographic & utilitarian sans', 'Lisbon', '2018'],
    ['Glacier Press', 'Sharp wedge serifs for architectural books', 'Reykjavik', '2023'],
    ['Grafton Foundry', 'Neo-grotesque corporate identity suites', 'Dublin', '2016'],
  ]],
  ['K', 'Foundries K', [
    ['Kestrel Type', 'Aerospace instrument & tabular numeric fonts', 'Basel', '2020'],
    ['Kino Letter', 'Condensed poster woodtype revivals', 'Prague', '2019'],
    ['Kuro Studio', 'Minimal kana-harmonised Latin sans', 'Tokyo', '2022'],
  ]],
  ['M', 'Foundries M', [
    ['Meridian Type', 'Multi-axis width & weight workhorses', 'Copenhagen', '2018'],
    ['Monolith Foundry', 'Brutalist slab & architectural stencil cuts', 'Rotterdam', '2017'],
    ['Morrow Lab', 'Experimental ink-trap display alphabets', 'Montreal', '2023'],
  ]],
  ['O', 'Foundries O', [
    ['Ochre Press', 'Warm humanist book faces & italics', 'Milan', '2015'],
    ['Orbis Type', 'Wayfinding & transit signage families', 'Stockholm', '2019'],
    ['Outlier Foundry', 'Reverse-contrast editorial headline cuts', 'Brooklyn', '2021'],
  ]],
  ['P', 'Foundries P', [
    ['Paragon Letter', 'Swiss grid neo-grotesks & technical icons', 'Geneva', '2014'],
    ['Pillar Studio', 'Tall narrow display & magazine mastheads', 'Warsaw', '2020'],
    ['Plinth Type', 'Architectural inscriptions & incised serifs', 'Rome', '2018'],
  ]],
  ['R', 'Foundries R', [
    ['Radian Type', 'Precision engineering & CAD monospace', 'Munich', '2022'],
    ['Redwood Press', 'Organic brushed & calligraphic scripts', 'Portland', '2017'],
    ['Rift Foundry', 'High-velocity italic sport & broadcast type', 'Melbourne', '2021'],
  ]],
  ['S', 'Foundries S', [
    ['Solstice Type', 'Balanced transitional serifs for web & print', 'Antwerp', '2016'],
    ['Strata Foundry', 'Layered isometric & modular grid glyphs', 'Seoul', '2023'],
    ['Sable Studio', 'Soft-cornered editorial & packaging sans', 'Madrid', '2019'],
  ]],
  ['V', 'Foundries V', [
    ['Vanguard Type', 'Kinetic variable width headline systems', 'Toronto', '2020'],
    ['Vellum Press', 'Renaissance Venetian text revivals', 'Florence', '2013'],
    ['Vertex Foundry', 'Pixel-snapped UI & embedded screen fonts', 'Helsinki', '2022'],
  ]],
  ['Z', 'Foundries Z', [
    ['Zenith Type', 'Ultra-wide geometric display & title suites', 'Zurich', '2021'],
    ['Zephyr Foundry', 'Airy hairline sans & luxury editorial cuts', 'Paris', '2018'],
    ['Zircon Studio', 'Faceted brutalist numerals & exhibition type', 'Vienna', '2024'],
  ]],
];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const groupsContainer = document.querySelector('[data-groups]');
const alphaRail = document.querySelector('[data-alpha-rail]');
const alphaPill = document.querySelector('[data-alpha-pill]');
const loupe = document.querySelector('[data-loupe]');
const loupeChar = document.querySelector('[data-loupe-char]');
const loupeSub = document.querySelector('[data-loupe-sub]');
const activeSummary = document.querySelector('[data-active-summary]');

const populated = new Map();
DIRECTORY.forEach(([letter, label, studios]) => {
  const section = document.createElement('section');
  section.className = 'letter-group';
  section.dataset.letter = letter;
  section.id = `letter-${letter}`;
  section.innerHTML = `
    <div class="group-head">
      <div class="group-left">
        <span class="group-glyph">${letter}</span>
        <span class="group-sub">${label}</span>
      </div>
      <span class="group-count">${studios.length} entries</span>
      <div class="group-bar" data-bar></div>
    </div>
    <div class="cards">
      ${studios
        .map(
          ([name, blurb, city, year]) => `
        <article class="studio-card">
          <h2>${name}</h2>
          <p>${blurb}</p>
          <div class="studio-foot"><span>${city}</span><span>Est. ${year}</span></div>
        </article>`,
        )
        .join('')}
    </div>
  `;
  groupsContainer.appendChild(section);
  populated.set(letter, { section, count: studios.length });
});

const railButtons = new Map();
ALPHABET.forEach((letter) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = populated.has(letter) ? 'alpha-btn' : 'alpha-btn is-empty';
  btn.textContent = letter;
  btn.dataset.alpha = letter;
  if (!populated.has(letter)) btn.disabled = true;
  alphaRail.appendChild(btn);
  railButtons.set(letter, btn);
});

const pillTo = gsap.quickTo(alphaPill, 'y', { duration: INDICATOR_DURATION, ease: 'power3.out' });
const loupeTo = gsap.quickTo(loupe, 'y', { duration: INDICATOR_DURATION, ease: 'power3.out' });

const groupList = DIRECTORY.map(([letter]) => ({ letter, ...populated.get(letter) }));
let activeLetter = '';

function setActiveLetter(letter, immediate = false) {
  if (letter === activeLetter && !immediate) return;
  activeLetter = letter;

  const targetBtn = railButtons.get(letter);
  const railTop = alphaRail.getBoundingClientRect().top;
  const btnRect = targetBtn.getBoundingClientRect();
  const pillY = btnRect.top - railTop;
  const loupeY = Math.max(0, Math.min(alphaRail.offsetHeight - 58, pillY + btnRect.height * 0.5 - 29));

  if (immediate) {
    gsap.set(alphaPill, { y: pillY });
    gsap.set(loupe, { y: loupeY });
  } else {
    pillTo(pillY);
    loupeTo(loupeY);
  }

  const activeIdx = ALPHABET.indexOf(letter);
  ALPHABET.forEach((char, idx) => {
    const btn = railButtons.get(char);
    btn.classList.toggle('is-active', char === letter);
    btn.classList.toggle('is-near', populated.has(char) && Math.abs(idx - activeIdx) === 1);
  });

  groupList.forEach(({ letter: key, section }) => {
    const active = key === letter;
    section.classList.toggle('is-active', active);
    gsap.to(section.querySelector('[data-bar]'), {
      scaleX: active ? 1 : 0,
      duration: immediate ? 0 : 0.35,
      ease: 'power2.out',
      overwrite: true,
    });
  });

  const entry = populated.get(letter);
  loupeChar.textContent = letter;
  loupeSub.textContent = String(entry.count).padStart(2, '0');
  activeSummary.textContent = `Section ${letter} · ${entry.count} foundries`;
}

function flashSection(letter) {
  const { section } = populated.get(letter);
  const cards = section.querySelectorAll('.studio-card');
  gsap.fromTo(
    cards,
    { borderColor: '#bef264', y: -4 },
    {
      borderColor: 'rgba(190, 242, 100, 0.28)',
      y: 0,
      duration: HIGHLIGHT_DURATION,
      stagger: 0.06,
      ease: 'power2.out',
      overwrite: true,
    },
  );
  gsap.fromTo(
    loupe,
    { scale: 1.14 },
    { scale: 1, duration: 0.42, ease: 'back.out(2)', overwrite: true },
  );
}

function syncFromScroll(immediate = false) {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const y = window.scrollY;
  if (y >= maxScroll - 4) {
    setActiveLetter(groupList[groupList.length - 1].letter, immediate);
    return;
  }
  const focusY = y + window.innerHeight * FOCUS_FRACTION;
  let picked = groupList[0].letter;
  for (let i = 0; i < groupList.length; i++) {
    if (groupList[i].section.offsetTop <= focusY) {
      picked = groupList[i].letter;
    }
  }
  setActiveLetter(picked, immediate);
}

syncFromScroll(true);

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate() {
    syncFromScroll(false);
  },
  onRefresh() {
    syncFromScroll(true);
  },
});

populated.forEach(({ section }, letter) => {
  railButtons.get(letter).addEventListener('click', () => {
    const targetTop = Math.max(0, section.offsetTop - JUMP_OFFSET);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
    setActiveLetter(letter, false);
    flashSection(letter);
  });
});

window.addEventListener('resize', () => {
  syncFromScroll(true);
  ScrollTrigger.refresh();
});
