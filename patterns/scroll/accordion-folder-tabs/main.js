/**
 * Accordion folder tabs: stepped sticky dossier sheets slide upward and lock beneath a
 * persistent top archive bar, while ScrollTrigger synchronizes the active file readout
 * and subtly recesses each covered folder body.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the top meter and body recess lag behind scroll
const RECESS_OPACITY = 0.42; // opacity of an earlier folder body once covered by the next tab
// ---------------------------------------------------------------------------------------------

const folders = [...document.querySelectorAll('[data-folder]')];
const activeFile = document.querySelector('[data-active-file]');
const meter = document.querySelector('[data-meter]');

const state = { progress: 0 };

const updateBar = (p) => {
  gsap.set(meter, { scaleX: p });
  const idx = Math.min(folders.length - 1, Math.floor(p * (folders.length - 0.001)));
  const name = folders[idx].dataset.name;
  activeFile.textContent = `FILE 0${idx + 1} / 0${folders.length} · ${name}`;
};

updateBar(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    updateBar(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-stack]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Gently dim each folder body as the next dossier rises over it.
folders.slice(0, -1).forEach((folder, idx) => {
  const next = folders[idx + 1];
  const body = folder.querySelector('.folder-body');
  gsap.to(body, {
    opacity: RECESS_OPACITY,
    ease: 'none',
    scrollTrigger: {
      trigger: next,
      start: 'top 85%',
      end: 'top 25%',
      scrub: SCRUB,
    },
  });
});
