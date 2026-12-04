/**
 * Swipe-to-archive notification. The card is a direct-manipulation drag: it tracks the pointer
 * one to one while a red archive layer underneath fades in proportionally to travel, tilting
 * slightly with distance. Releasing past the threshold flies the card out and the next
 * notification drops into place; releasing early springs it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 150; // px of travel past which a release archives the card
const MAX = 380; // px of travel where the drag clamps
const TILT = 0.03; // degrees of rotation per px of travel
const RUBBER = 0.16; // how much of a leftward (wrong-way) drag follows the pointer
// ---------------------------------------------------------------------------------------------

const FEED = [
  { who: 'CF', tone: '#c4552f', title: 'Claire Fontaine mentioned you', preview: '"the new lockup feels right — let\'s lock it before Friday"', time: '2m' },
  { who: 'DR', tone: '#31624f', title: 'Deploy succeeded', preview: 'aurora-web@2.4.1 is live on production · 0 errors', time: '18m' },
  { who: 'WR', tone: '#33518c', title: 'Weekly report is ready', preview: 'Audience up 14% week over week — the launch post is working', time: '1h' },
  { who: 'MT', tone: '#8a6326', title: 'Marco approved your request', preview: 'Access to the design systems repo was granted', time: '3h' },
];

const slot = document.querySelector('[data-slot]');
const card = document.querySelector('[data-card]');
const action = document.querySelector('[data-action]');
const who = document.querySelector('[data-who]');
const title = document.querySelector('[data-title]');
const preview = document.querySelector('[data-preview]');
const time = document.querySelector('[data-time]');
const nextList = document.querySelector('[data-next]');

let index = 0;

function render() {
  const item = FEED[index];
  who.textContent = item.who;
  who.style.background = item.tone;
  title.textContent = item.title;
  preview.textContent = item.preview;
  time.textContent = item.time;
  nextList.innerHTML = [1, 2]
    .map((step) => {
      const up = FEED[(index + step) % FEED.length];
      return `<li><span>${up.title}</span><span>${up.time}</span></li>`;
    })
    .join('');
}

let dragging = false;
let startX = 0;
let dx = 0;

function onDown(event) {
  dragging = true;
  startX = event.clientX;
  dx = 0;
  card.setPointerCapture(event.pointerId);
  card.classList.add('grabbing');
  gsap.killTweensOf(card);
}

function onMove(event) {
  if (!dragging) return;
  const raw = event.clientX - startX;
  dx = raw >= 0 ? Math.min(MAX, raw) : raw * RUBBER;
  gsap.set(card, { x: dx, rotation: dx * TILT });
  gsap.set(action, { opacity: Math.min(1, Math.max(0, dx / THRESHOLD)) });
}

function onUp() {
  if (!dragging) return;
  dragging = false;
  card.classList.remove('grabbing');
  if (dx > THRESHOLD) {
    archive();
  } else {
    gsap.to(card, { x: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.55)' });
    gsap.to(action, { opacity: 0, duration: 0.3 });
  }
}

function archive() {
  gsap.to(card, {
    x: slot.clientWidth + 90,
    rotation: 9,
    autoAlpha: 0,
    duration: 0.55,
    ease: 'power3.in',
    onComplete: advance,
  });
}

function advance() {
  index = (index + 1) % FEED.length;
  render();
  gsap.set(card, { x: 0, rotation: 0 });
  gsap.set(action, { opacity: 0 });
  gsap.fromTo(card, { y: -30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' });
}

card.addEventListener('pointerdown', onDown);
card.addEventListener('pointermove', onMove);
card.addEventListener('pointerup', onUp);
card.addEventListener('pointercancel', onUp);

render();
