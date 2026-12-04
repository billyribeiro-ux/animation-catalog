/**
 * Accordion slice expand. Five vertical image slices share one flex row; the hovered slice
 * eases to a wider flex-grow while its siblings compress, and the chapter readout in the
 * header and footer follows the pointer. Leaving the strip returns the accordion to the
 * first chapter. The flex-grow transition is the whole technique — the wider slice buys
 * legibility for its title while the row's total width never changes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ACTIVE_GROW = 3.4; // flex-grow of the hovered slice (CSS mirrors this)
const REST_GROW = 1; // flex-grow of every other slice
// ---------------------------------------------------------------------------------------------

const CHAPTERS = [
  { no: '01', name: 'The Gate', desc: 'A five-bar iron gate, unlocked since 1974, opens onto the floodplain road.' },
  { no: '02', name: 'Floodplain', desc: 'February water redraws the fields; the path chooses its line fresh each morning.' },
  { no: '03', name: 'The Long Field', desc: 'Half a mile of rough grass between hedges, running exactly along the meridian.' },
  { no: '04', name: 'Slate Beds', desc: 'Old quarry terraces step down to the estuary under beds of blue-grey slate.' },
  { no: '05', name: 'Estuary', desc: 'Where the field gives up, the mudflats take over and the sky doubles itself.' },
];

const strip = document.querySelector('[data-strip]');
const slices = [...document.querySelectorAll('[data-slice]')];
const nowNo = document.querySelector('[data-now-no]');
const nowName = document.querySelector('[data-now-name]');
const desc = document.querySelector('[data-desc]');
const count = document.querySelector('[data-count]');

const setChapter = (index) => {
  slices.forEach((slice, i) => slice.classList.toggle('is-active', i === index));
  const chapter = CHAPTERS[index];
  nowNo.textContent = chapter.no;
  nowName.textContent = chapter.name;
  desc.textContent = chapter.desc;
  count.textContent = `${chapter.no} / 05`;
};

slices.forEach((slice, i) => {
  slice.addEventListener('pointerenter', () => setChapter(i));
});
strip.addEventListener('pointerleave', () => setChapter(0));

setChapter(0);
