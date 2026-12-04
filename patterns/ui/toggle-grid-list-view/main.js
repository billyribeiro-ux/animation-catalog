/**
 * View-mode switch for a file library. Toggling flips the whole panel between a three-column
 * grid and a stacked list: Flip records every card's position and size before the class
 * change and animates the reflow (thumbs shrink into list thumbnails), while the switch's
 * white pill glides behind the icon that matches the current view.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_TIME = 0.85; // seconds for the card reflow
const FLIP_STAGGER = 0.02; // seconds between cards
const PILL_TIME = 0.5; // seconds for the active pill to glide
const ICON_ON = '#191713';
const ICON_OFF = '#a29b8a';
// ---------------------------------------------------------------------------------------------

const listEl = document.querySelector('.files');
const viewSwitch = document.querySelector('.view-switch');
const pill = viewSwitch.querySelector('.pill');
const gridBtn = viewSwitch.querySelector('[data-view="grid"]');
const listBtn = viewSwitch.querySelector('[data-view="list"]');
const files = [...document.querySelectorAll('.file')];
let listMode = false;

const travel = listBtn.offsetLeft - gridBtn.offsetLeft;
const setIcons = (mode) => {
  const paint = (el, color) => gsap.set(el, { color });
  paint(gridBtn, mode ? ICON_OFF : ICON_ON);
  paint(listBtn, mode ? ICON_ON : ICON_OFF);
};
setIcons(false);
gsap.set(pill, { x: 0 });

viewSwitch.addEventListener('click', () => {
  listMode = !listMode;
  const state = Flip.getState(files);
  listEl.classList.toggle('is-list', listMode);
  Flip.from(state, {
    duration: FLIP_TIME,
    ease: 'power2.inOut',
    stagger: FLIP_STAGGER,
    nested: true,
  });
  gsap.to(pill, { x: listMode ? travel : 0, duration: PILL_TIME, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(gridBtn, { color: listMode ? ICON_OFF : ICON_ON, duration: 0.35, overwrite: 'auto' });
  gsap.to(listBtn, { color: listMode ? ICON_ON : ICON_OFF, duration: 0.35, overwrite: 'auto' });
});
