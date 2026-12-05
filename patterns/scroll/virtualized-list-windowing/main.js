/**
 * Virtualized list windowing.
 *
 * The scroller here is the window itself: a spacer wrap sized to ROWS * ROW_H gives the page
 * its real 52,000px scroll range, while a sticky stage renders only a pool of POOL row nodes.
 * Every frame reads window.scrollY, computes the visible row window, translates each pool
 * node into place and reassigns its contents when it takes a new virtual row — the classic
 * recycle-on-scroll technique, with a live window/nodes/swaps readout and a minimap thumb.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 1000; // virtual row count; the wrap is sized to ROWS * ROW_H
const ROW_H = 52; // pixel height of one virtual row
const POOL = 16; // live DOM nodes that recycle through the window
const MILESTONE_EVERY = 50; // every Nth row gets the accent treatment
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const view = document.querySelector('.view');
const windowReadout = document.querySelector('[data-window]');
const nodesReadout = document.querySelector('[data-nodes]');
const swapsReadout = document.querySelector('[data-swaps]');
const thumb = document.querySelector('[data-thumb]');

wrap.style.height = `${ROWS * ROW_H}px`;

// Deterministic pseudo-random ledger so every visit renders the same data.
let seed = 20261104;
const nextRandom = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const PREFIX = ['Meridian', 'Cascade', 'Halcyon', 'Nordwind', 'Vertex', 'Basalt', 'Cobalt', 'Ember', 'Juniper', 'Kepler', 'Lumen', 'Nimbus', 'Orchard', 'Pinnacle', 'Quarry', 'Sable'];
const SUFFIX = ['Holdings', 'Studio', 'Systems', 'Works', 'Labs', 'Union', 'Collective', 'Trading', 'Foundry', 'Civic'];
const CATEGORY = ['invoices', 'payroll', 'vendors', 'transfers', 'fees'];

const rowFor = (index) => {
  const r = Math.floor(nextRandom() * 100000);
  return {
    name: `${PREFIX[(index * 7 + r) % PREFIX.length]} ${SUFFIX[(index * 3 + r) % SUFFIX.length]}`,
    category: CATEGORY[(index + r) % CATEGORY.length],
    amount: 120 + (r % 98000) / 100,
    share: 4 + (r % 92) / 100,
  };
};

const fmt = (value) => value.toLocaleString('en-US');
const pad4 = (value) => String(value).padStart(4, '0');

const pool = [];
for (let slot = 0; slot < POOL; slot++) {
  const node = document.createElement('div');
  node.className = 'vrow';
  const inner = document.createElement('div');
  inner.className = 'inner';
  inner.innerHTML =
    '<span class="idx"></span><span class="who"></span><span class="cat"><i></i></span><span class="amt"></span><span class="meter"><i></i></span>';
  node.appendChild(inner);
  view.appendChild(node);
  pool.push({ node, idx: node.querySelector('.idx'), who: node.querySelector('.who'), cat: node.querySelector('.cat i'), amt: node.querySelector('.amt'), bar: node.querySelector('.meter i'), virtual: -1 });
}

let swaps = 0;
let lastStart = -1;

function render() {
  const local = Math.max(0, window.scrollY - wrap.offsetTop);
  const start = Math.max(0, Math.min(ROWS - POOL, Math.floor(local / ROW_H)));
  const rows = start !== lastStart;
  lastStart = start;
  const viewTop = view.getBoundingClientRect().top;

  for (let slot = 0; slot < POOL; slot++) {
    const entry = pool[slot];
    const index = start + slot;
    entry.node.style.transform = `translateY(${wrap.offsetTop + index * ROW_H - window.scrollY - viewTop}px)`;
    if (entry.virtual !== index) {
      entry.virtual = index;
      swaps += 1;
      const data = rowFor(index);
      entry.idx.textContent = pad4(index);
      entry.who.textContent = data.name;
      entry.cat.textContent = data.category;
      entry.amt.textContent = `$${fmt(data.amount)}`;
      entry.bar.style.width = `${Math.min(100, data.share * 1.08)}%`;
      entry.node.classList.toggle('stripe', index % 2 === 1);
      entry.node.classList.toggle('milestone', index % MILESTONE_EVERY === 0);
    }
  }

  if (rows) {
    windowReadout.textContent = `${pad4(start)}–${pad4(start + POOL - 1)}`;
    swapsReadout.textContent = fmt(swaps);
    thumb.style.top = `${(start / ROWS) * 100}%`;
    thumb.style.height = `${(POOL / ROWS) * 100}%`;
  }
}

function frame() {
  render();
  requestAnimationFrame(frame);
}

render();
requestAnimationFrame(frame);

window.addEventListener('resize', render);
