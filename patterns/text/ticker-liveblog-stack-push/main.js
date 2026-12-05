/**
 * Liveblog stack. New entries arrive on a clock and are prepended to a fixed stack: the
 * entry's slot expands from zero height (pushing every older headline down) while the
 * headline itself slides down into the slot with a soft back-out overshoot, which reads
 * as the spring in the push. A ticking studio clock, ageing timestamps and a pulsing
 * status dot keep the column alive between arrivals.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTRY_EVERY = 1.35; // seconds between arrivals
const PUSH = 0.7; // seconds for the slot to expand and push the stack down
const SLIDE = 0.6; // seconds for the headline to slide into its slot
const KEEP = 7; // entries kept in the stack
const POOL = [
  ['Stage', '#a3512a', 'Lights down — the keynote begins on time'],
  ['Product', '#2a6a3f', 'Atlas 4 opens with a live restore of a 40 TB cluster'],
  ['Numbers', '#8a6d1f', 'Cold starts are down 61 percent year over year'],
  ['Demo', '#275b8a', 'The editor rebuilds the graph while queries keep running'],
  ['Roadmap', '#5b3a8a', 'Region 14 goes to general availability next Tuesday'],
  ['Price', '#8a2a4a', 'Storage tiers drop to $0.021 per gigabyte-month'],
  ['QA', '#4a6a1f', 'First question from the floor: what breaks at 10k writers?'],
  ['Product', '#2a6a3f', 'Atlas Sync lands on mobile this quarter'],
  ['Numbers', '#8a6d1f', '99.995 percent uptime across the last four quarters'],
  ['Stage', '#a3512a', 'The founders of Helio join on stage, unannounced'],
  ['Roadmap', '#5b3a8a', 'The open protocol spec is promised before New Year'],
  ['QA', '#4a6a1f', 'Wrap-up: everything announced today ships before March'],
];
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const clockEl = document.querySelector('[data-clock]');
const countEl = document.querySelector('[data-count]');
let arrivals = 0;
let cursor = 0;

function addEntry(item, animate, created) {
  const li = document.createElement('li');
  li.className = 'entry';
  li.innerHTML = `<div class="inner">
      <div class="meta2">
        <span class="tag" style="--tag:${item[1]}">${item[0]}</span>
        ${animate ? '<span class="new">New</span>' : ''}
        <span class="age" data-age>now</span>
      </div>
      <h2>${item[2]}</h2>
    </div>`;
  li._created = created || Date.now();
  stack.prepend(li);
  const inner = li.firstElementChild;
  const height = inner.getBoundingClientRect().height;
  if (animate) {
    gsap.set(li, { height: 0 });
    gsap.set(inner, { yPercent: -80, opacity: 0 });
    gsap.to(li, { height, duration: PUSH, ease: 'power2.inOut' });
    gsap.to(inner, { yPercent: 0, opacity: 1, duration: SLIDE, ease: 'back.out(1.5)' });
    gsap.to(li.querySelector('.new'), { opacity: 0, duration: 0.6, delay: 2.4 });
    arrivals += 1;
    countEl.textContent = `${arrivals} updates this hour`;
  } else {
    li.style.height = `${height}px`;
  }
  while (stack.children.length > KEEP) stack.lastElementChild.remove();
}

function nextEntry() {
  addEntry(POOL[cursor % POOL.length], true);
  cursor += 1;
}

function refreshAges() {
  const now = Date.now();
  stack.querySelectorAll('[data-age]').forEach((el) => {
    const seconds = Math.max(0, Math.round((now - el.closest('.entry')._created) / 1000));
    el.textContent = seconds < 8 ? 'now' : seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)}m ago`;
  });
}

function refreshClock() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  clockEl.textContent = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

const now = Date.now();
addEntry(POOL[9], false, now - 150000);
addEntry(POOL[5], false, now - 95000);
addEntry(POOL[2], false, now - 24000);
refreshAges();
refreshClock();
setInterval(nextEntry, ENTRY_EVERY * 1000);
setInterval(refreshAges, 1000);
setInterval(refreshClock, 1000);
