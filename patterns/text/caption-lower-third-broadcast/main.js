/**
 * Broadcast lower third.
 *
 * One repeating master timeline walks three stories through the classic
 * television rhythm: the backing bar slides in, the accent bar grows, the flag
 * pops, the headline slides out of a clip mask, the sub-line settles, the whole
 * thing holds for the story, then everything exits in reverse order. Content is
 * swapped while the card is off screen, and a live bug clock plus film grain
 * keep the frame breathing during holds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 5.8;      // seconds per story: in, hold, out, breath
const HOLD_UNTIL = 3.5; // second in the cycle when the exit begins
const DRIFT_TIME = 16;  // seconds of the slow Ken Burns drift on the footage
const STORIES = [
  { flag: 'BREAKING', slot: 'Coastal Desk', title: 'Storm cell crosses the coastline tonight', place: 'Falmouth harbour', note: 'Live pictures' },
  { flag: 'DEVELOPING', slot: 'Transport Desk', title: 'Harbour line reopens after weekend repairs', place: 'Eastern quay', note: 'Reporter on scene' },
  { flag: 'TONIGHT', slot: 'City Desk', title: 'Council approves the riverfront plan', place: 'City hall', note: 'Vote passed 9–4' },
];
// ---------------------------------------------------------------------------------------------

const lt = document.querySelector('[data-lt]');
const accent = document.querySelector('[data-accent]');
const flag = document.querySelector('[data-flag]');
const slot = document.querySelector('[data-slot]');
const line = document.querySelector('[data-line]');
const sub = document.querySelector('[data-sub]');
const place = document.querySelector('[data-place]');
const note = document.querySelector('[data-note]');
const clockEl = document.querySelector('[data-clock]');

gsap.set(lt, { xPercent: -112 });
gsap.set(accent, { scaleY: 0, transformOrigin: '50% 100%' });
gsap.set(line, { xPercent: 108 });
gsap.set(flag, { autoAlpha: 0, scale: 0.55 });
gsap.set(slot, { autoAlpha: 0 });
gsap.set(sub, { autoAlpha: 0, y: 14 });

const setContent = (i) => {
  const story = STORIES[i];
  flag.textContent = story.flag;
  slot.textContent = story.slot;
  line.textContent = story.title;
  place.textContent = story.place;
  note.textContent = story.note;
};
setContent(0);

const master = gsap.timeline({ repeat: -1, defaults: { ease: 'power3.out' } });
STORIES.forEach((_, i) => {
  const base = i * CYCLE;
  const hold = base + HOLD_UNTIL;
  master
    .call(setContent, [i], base)
    .to(lt, { xPercent: 0, duration: 0.55 }, base)
    .to(accent, { scaleY: 1, transformOrigin: '50% 100%', duration: 0.42 }, base + 0.12)
    .fromTo(flag, { autoAlpha: 0, scale: 0.55 }, { autoAlpha: 1, scale: 1, duration: 0.32, ease: 'back.out(1.7)', immediateRender: false }, base + 0.3)
    .to(slot, { autoAlpha: 1, duration: 0.3 }, base + 0.42)
    .fromTo(line, { xPercent: 108 }, { xPercent: 0, duration: 0.62, ease: 'power4.out', immediateRender: false }, base + 0.5)
    .fromTo(sub, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.42, immediateRender: false }, base + 0.78)
    .to(sub, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, hold)
    .to(line, { xPercent: -110, duration: 0.48, ease: 'power3.in' }, hold + 0.15)
    .to([flag, slot], { autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, hold + 0.4)
    .to(accent, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.38, ease: 'power2.in' }, hold + 0.55)
    .to(lt, { xPercent: -112, duration: 0.52, ease: 'power3.in' }, hold + 0.7);
});

// Ambient life: slow drift on the footage and a wall-clock bug readout.
gsap.to('.footage', { scale: 1.12, xPercent: 2.5, yPercent: -2, duration: DRIFT_TIME, yoyo: true, repeat: -1, ease: 'sine.inOut' });

const tickClock = () => {
  const now = new Date();
  clockEl.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
};
tickClock();
setInterval(tickClock, 1000);
