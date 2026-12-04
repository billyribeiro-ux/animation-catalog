/**
 * Profile hover card. A short intent delay separates a pointer pass from a real look, then
 * one shared card is filled from the hovered name, anchored to it, and scales in while
 * fading. Leaving the name (or the card) retires it after a brief grace period.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INTENT = 0.18; // seconds of hover before the card may appear
const ARRIVE = 1.9; // seconds the card takes to scale in (kept long so the motion reads)
const EASE = 'power2.inOut'; // arrival curve
const GRACE = 0.25; // seconds before a left pointer actually closes the card
const GAP = 12; // px between the name and the card
const SCALE_FROM = 0.94; // card scale at the start of the entrance
// ---------------------------------------------------------------------------------------------

const users = [...document.querySelectorAll('.user')];
const card = document.querySelector('[data-card]');
const fields = {
  img: card.querySelector('[data-card-img]'),
  name: card.querySelector('[data-card-name]'),
  handle: card.querySelector('[data-card-handle]'),
  role: card.querySelector('[data-card-role]'),
  bio: card.querySelector('[data-card-bio]'),
  rep: card.querySelector('[data-card-rep]'),
  answers: card.querySelector('[data-card-answers]'),
  since: card.querySelector('[data-card-since]'),
};
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let flow = null;
let intentTimer = 0;
let graceTimer = 0;
let isOpen = false;

function fill(link) {
  const data = link.dataset;
  fields.img.src = data.img || '/assets/abstract-03.jpg';
  fields.name.textContent = data.name || 'Member';
  fields.handle.textContent = data.handle || '@member';
  fields.role.textContent = data.role || 'Member';
  fields.bio.textContent = data.bio || '';
  fields.rep.textContent = data.rep || '—';
  fields.answers.textContent = data.answers || '—';
  fields.since.textContent = data.since || '—';
}

function anchor(link) {
  const rect = link.getBoundingClientRect();
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  let top = rect.bottom + GAP;
  if (top + height > window.innerHeight - 12) top = Math.max(12, rect.top - height - GAP);
  const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;
}

function open(link) {
  fill(link);
  anchor(link);
  if (isOpen) return;
  isOpen = true;
  card.setAttribute('aria-hidden', 'false');
  flow?.kill();
  flow = gsap.fromTo(
    card,
    { autoAlpha: 0, scale: SCALE_FROM, y: -8 },
    { autoAlpha: 1, scale: 1, y: 0, duration: REDUCED ? 0 : ARRIVE, ease: EASE }
  );
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  card.setAttribute('aria-hidden', 'true');
  flow?.kill();
  flow = gsap.to(card, { autoAlpha: 0, scale: SCALE_FROM, y: -6, duration: 0.3, ease: 'power2.in' });
}

users.forEach((link) => {
  link.addEventListener('pointerenter', () => {
    window.clearTimeout(graceTimer);
    window.clearTimeout(intentTimer);
    intentTimer = window.setTimeout(() => open(link), REDUCED ? 0 : INTENT * 1000);
  });
  link.addEventListener('pointerleave', () => {
    window.clearTimeout(intentTimer);
    graceTimer = window.setTimeout(close, GRACE * 1000);
  });
  link.addEventListener('focus', () => open(link));
});

card.addEventListener('pointerenter', () => window.clearTimeout(graceTimer));
card.addEventListener('pointerleave', () => {
  graceTimer = window.setTimeout(close, GRACE * 1000);
});

window.addEventListener('resize', () => {
  if (isOpen) gsap.set(card, { scale: 1, y: 0 });
});
