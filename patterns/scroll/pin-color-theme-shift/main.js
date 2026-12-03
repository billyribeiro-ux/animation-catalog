/**
 * Colour theme shift. A pinned statement section holds one composition while the whole
 * palette — background, headline ink, muted copy, accent rules and the big index numeral —
 * crossfades between three curated colour themes. Two GSAP colour tweens per channel carry
 * the crossfades; a chapter readout and the swatch row follow the active theme.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PALETTES = [
  { name: 'Sage', bg: '#eef0ea', ink: '#1d241f', soft: '#5c665e', accent: '#b8451a' },
  { name: 'Moss', bg: '#171e1a', ink: '#e8ede6', soft: '#93a096', accent: '#e0c26a' },
  { name: 'Umber', bg: '#291a14', ink: '#f3e7da', soft: '#a08a7a', accent: '#e07a4e' },
];
const CROSSFADE = 0.44; // share of the timeline each crossfade occupies (timeline spans 0-1)
// ---------------------------------------------------------------------------------------------

const nameEl = document.querySelector('[data-name]');
const indexEl = document.querySelector('[data-index]');
const indexBig = document.querySelector('[data-index-big]');
const countEl = document.querySelector('[data-count]');
const chips = [...document.querySelectorAll('[data-chip]')];

let current = -1; // chapter currently shown, so the DOM is only touched on change

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    onUpdate(self) {
      const chapter = Math.min(PALETTES.length - 1, Math.floor(self.progress * PALETTES.length));
      if (chapter !== current) {
        current = chapter;
        const palette = PALETTES[chapter];
        nameEl.textContent = palette.name;
        indexEl.textContent = String(chapter + 1).padStart(2, '0');
        indexBig.textContent = String(chapter + 1).padStart(2, '0');
        countEl.textContent = `${String(chapter + 1).padStart(2, '0')} / ${String(PALETTES.length).padStart(2, '0')}`;
        chips.forEach((chip, index) => chip.classList.toggle('dim', index !== chapter));
      }
    },
  },
});

// Each crossfade moves every colour channel of the theme at once.
const crossfadeTo = (index, at) => {
  const palette = PALETTES[index];
  timeline
    .to('[data-theme-bg]', { backgroundColor: palette.bg, duration: CROSSFADE }, at)
    .to('[data-theme-ink]', { color: palette.ink, duration: CROSSFADE }, at)
    .to('[data-theme-soft]', { color: palette.soft, duration: CROSSFADE }, at)
    .to('[data-accent-fg]', { color: palette.accent, duration: CROSSFADE }, at)
    .to('[data-accent-bg]', { backgroundColor: palette.accent, duration: CROSSFADE }, at);
};

crossfadeTo(1, 0);
crossfadeTo(2, 1 - CROSSFADE);
