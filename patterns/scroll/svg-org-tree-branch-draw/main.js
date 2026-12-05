/**
 * Org chart grown by scroll. Cards are laid out on three levels; one scrubbed timeline
 * (11 nodes, one segment each) draws every elbow connector from its parent with a dash
 * offset, then pops the child card in. The CEO card is present from the start, and a
 * readout totals headcount and teams as branches land.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the chart lags behind the scroll
const TRACK_VH = 560; // scroll track length, in viewport heights
const CARD_W = 150; // card width, px (matches the stylesheet)
// ---------------------------------------------------------------------------------------------

// levels: y as a fraction of stage height; reports use the seven even x slots
const NODES = [
  { name: 'Mara Ellison', role: 'Chief Executive', head: 4, x: 0.5, y: 0.2, parent: -1, tint: '#0e7c66' },
  { name: 'Jonah Reyes', role: 'Head of Design', head: 16, x: 0.24, y: 0.5, parent: 0, tint: '#b8451a' },
  { name: 'Priya Natarajan', role: 'Head of Engineering', head: 31, x: 0.5, y: 0.5, parent: 0, tint: '#2465d8' },
  { name: 'Tomas Lindqvist', role: 'Head of Film', head: 12, x: 0.76, y: 0.5, parent: 0, tint: '#8a6a1f' },
  { name: 'Alice Chen', role: 'Product Designer', head: 6, x: 0.085, y: 0.8, parent: 1, tint: '#b8451a' },
  { name: 'Samuel Osei', role: 'Brand Designer', head: 5, x: 0.223, y: 0.8, parent: 1, tint: '#b8451a' },
  { name: 'Dana Whitfield', role: 'Platform Lead', head: 12, x: 0.362, y: 0.8, parent: 2, tint: '#2465d8' },
  { name: 'Igor Melnyk', role: 'Apps Lead', head: 10, x: 0.5, y: 0.8, parent: 2, tint: '#2465d8' },
  { name: 'Noor Haddad', role: 'QA Lead', head: 6, x: 0.638, y: 0.8, parent: 2, tint: '#2465d8' },
  { name: 'June Park', role: 'Senior Editor', head: 4, x: 0.777, y: 0.8, parent: 3, tint: '#8a6a1f' },
  { name: 'Léo Marchand', role: 'Sound Lead', head: 3, x: 0.915, y: 0.8, parent: 3, tint: '#8a6a1f' },
];
const TOTAL_HEADS = NODES.reduce((sum, n) => sum + n.head, 0);

const stage = document.querySelector('.stage');
const wires = document.querySelector('[data-wires]');
const cardsBox = document.querySelector('[data-cards]');
const hcEl = document.querySelector('[data-hc]');
const teamsEl = document.querySelector('[data-teams]');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const NS = 'http://www.w3.org/2000/svg';
let tl = null;
let progress = 0;

function buildChart() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  wires.setAttribute('width', w);
  wires.setAttribute('height', h);
  wires.innerHTML = '';
  cardsBox.innerHTML = '';

  const rects = NODES.map((n) => ({ x: n.x * w - CARD_W / 2, y: n.y * h }));
  const paths = [];
  const cards = [];
  NODES.forEach((n, i) => {
    const card = document.createElement('div');
    card.className = 'card' + (i === 0 ? ' root' : '');
    card.style.left = rects[i].x + 'px';
    card.style.top = rects[i].y + 'px';
    const initials = n.name.split(' ').map((part) => part[0]).join('').slice(0, 2);
    card.innerHTML =
      '<div class="row"><span class="avatar" style="background:' + n.tint + '">' + initials + '</span>' +
      '<div class="who"><b>' + n.name + '</b><i>' + n.role + '</i></div></div>' +
      '<span class="chip">' + n.head + ' people</span>';
    cardsBox.appendChild(card);
    cards.push(card);
  });

  NODES.forEach((n, i) => {
    if (n.parent < 0) return;
    const p = rects[n.parent];
    const c = rects[i];
    const pb = p.y + cards[n.parent].offsetHeight;
    const ct = c.y;
    const mid = (pb + ct) / 2;
    const px = p.x + CARD_W / 2;
    const cx = c.x + CARD_W / 2;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M' + px.toFixed(1) + ' ' + pb.toFixed(1) + 'L' + px.toFixed(1) + ' ' + mid.toFixed(1) + 'L' + cx.toFixed(1) + ' ' + mid.toFixed(1) + 'L' + cx.toFixed(1) + ' ' + ct.toFixed(1));
    wires.appendChild(path);
    paths.push(path);
  });

  // starting states, set plainly before the timeline exists; the CEO is present from the start
  cards.forEach((card, i) => gsap.set(card, { autoAlpha: i === 0 ? 1 : 0, scale: i === 0 ? 1 : 0.92, yPercent: i === 0 ? 0 : 6 }));
  const lengths = paths.map((path) => {
    const L = path.getTotalLength();
    path.setAttribute('stroke-dasharray', L + ' ' + L);
    path.setAttribute('stroke-dashoffset', L);
    return L;
  });

  // each branch segment: the connector draws from its parent, then the card settles in
  const SEGMENTS = paths.length;
  const seg = 1 / SEGMENTS;
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate() {
        updateReadout(timeline);
      },
    },
  });
  paths.forEach((path, i) => {
    const t0 = i * seg;
    timeline.to(path, { attr: { 'stroke-dashoffset': 0 }, duration: seg * 0.55 }, t0);
    timeline.to(cards[i + 1], { autoAlpha: 1, scale: 1, yPercent: 0, duration: seg * 0.45, ease: 'power2.out' }, t0 + seg * 0.55);
  });
  return timeline;
}

function updateReadout(timeline) {
  progress = timeline ? timeline.progress() : progress;
  const SEGMENTS = NODES.length;
  const landed = 1 + Math.floor(progress * (SEGMENTS - 1) + 1e-4);
  let heads = 0;
  let teams = 0;
  for (let i = 0; i < Math.min(landed, NODES.length); i++) {
    heads += NODES[i].head;
    if (NODES[i].parent === 0) teams++;
  }
  hcEl.textContent = String(heads).padStart(3, '0');
  teamsEl.textContent = String(teams);
}

document.fonts.ready.then(() => {
  tl = buildChart();
});
window.addEventListener('resize', () => {
  tl = buildChart();
});
