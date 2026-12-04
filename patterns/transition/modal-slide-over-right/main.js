/**
 * Slide-over drawer. Clicking a shipment's Details button glides a full-height panel in from
 * the right over a dimmed backdrop, its sections staggering into place as it settles. The
 * drawer stays alive after arrival: an activity feed appends a timestamped row every couple
 * of beats and the current stage's dot pings, which is what a live logistics panel does.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 1.0;       // seconds for the drawer to glide in
const OUT = 0.6;         // seconds to slide back out
const STAGGER = 0.09;    // seconds between drawer sections
const FEED_EVERY = 1.1;  // seconds between activity rows
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const backdrop = document.querySelector('[data-backdrop]');
// The shipment rows carry data-s1/s2/s3 too, so every drawer query is scoped to the drawer.
const within = (sel) => drawer.querySelector(sel);
const feedEl = within('[data-feed]');
const idEl = within('[data-d-id]');
const routeEl = within('[data-d-route]');
const vesselEl = within('[data-d-vessel]');
const steps = [...drawer.querySelectorAll('[data-step]')];
const s1 = within('[data-s1]');
const s2 = within('[data-s2]');
const s3 = within('[data-s3]');
const reveals = gsap.utils.toArray(drawer.querySelectorAll('[data-reveal]'));

const EVENTS = [
  'Container sealed at origin terminal',
  'Customs documents accepted',
  'Vessel departed on schedule',
  'Passed Suez convoy grouping',
  'Reefer setpoint verified — 4.0°C',
  'Berth confirmed at destination',
  'Bill of lading issued and filed',
  'Tug assistance reserved for arrival',
];

let open = false;
let timer = null;
let feedIndex = 0;
let minutes = 8 * 60 + 12;

function fill(row) {
  idEl.textContent = row.dataset.id;
  routeEl.textContent = row.dataset.route;
  vesselEl.textContent = row.dataset.vessel;
  s1.textContent = row.dataset.s1;
  s2.textContent = row.dataset.s2;
  s3.textContent = row.dataset.s3;
  const stage = Number(row.dataset.stage);
  steps.forEach((li, i) => {
    li.classList.toggle('done', i < stage);
    li.classList.toggle('active', i === stage);
  });
}

function addEvent() {
  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  minutes += 6 + Math.floor(Math.random() * 9);
  const li = document.createElement('li');
  const stamp = document.createElement('span');
  stamp.textContent = `${hh}:${mm}`;
  li.appendChild(stamp);
  li.appendChild(document.createTextNode(EVENTS[feedIndex++ % EVENTS.length]));
  feedEl.prepend(li);
  gsap.from(li, { x: 14, autoAlpha: 0, duration: 0.35, ease: 'power2.out' });
  while (feedEl.children.length > 4) feedEl.lastElementChild.remove();
}

function openDrawer(row) {
  if (open) return;
  open = true;
  feedIndex = 0;
  minutes = 8 * 60 + 12;
  feedEl.innerHTML = '';
  fill(row);
  gsap.to(drawer, { xPercent: 0, duration: GLIDE, ease: 'power3.inOut' });
  gsap.to(backdrop, { autoAlpha: 1, duration: 0.5, ease: 'power1.out' });
  gsap.fromTo(reveals, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: STAGGER, ease: 'power2.out', delay: 0.28 });
  timer = setInterval(addEvent, FEED_EVERY * 1000);
}

function closeDrawer() {
  if (!open) return;
  open = false;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  gsap.to(drawer, { xPercent: 106, duration: OUT, ease: 'power3.in' });
  gsap.to(backdrop, { autoAlpha: 0, duration: 0.5, ease: 'power1.in' });
}

document.querySelectorAll('[data-details]').forEach((btn) => {
  btn.addEventListener('click', () => openDrawer(btn.closest('[data-id]')));
});
document.querySelector('[data-close]').addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDrawer();
});

// Starting state lives only in JS: a stylesheet translateX would be parsed by GSAP into a
// pixel x that xPercent tweens never undo, parking the drawer offscreen for good.
gsap.set(drawer, { xPercent: 106, autoAlpha: 1 });
