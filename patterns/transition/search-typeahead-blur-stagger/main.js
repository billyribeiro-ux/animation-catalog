/**
 * Typeahead blur stagger. Every keystroke rebuilds the suggestion list and the new rows
 * sharpen in from a soft smear: each row fades up while a blur-to-sharp filter tween lands,
 * staggered row by row. Clearing the query collapses the stack crisply — rows fold shut in
 * sequence — and the dropdown closes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLUR_IN = 0.45; // seconds a suggestion row takes to sharpen
const STAGGER = 0.035; // seconds between successive rows
const BLUR_FROM = 10; // px of blur a row enters with
const COLLAPSE = 0.3; // seconds a row takes to fold away when the query clears
// ---------------------------------------------------------------------------------------------

const CATALOGUE = [
  { name: 'Linen Duvet Cover — Stone', cat: 'Bedding', price: 129 },
  { name: 'Linen Duvet Cover — Moss', cat: 'Bedding', price: 129 },
  { name: 'Linen Duvet Set + Shams', cat: 'Bedding', price: 189 },
  { name: 'Linen Curtain Panel, 3 m', cat: 'Living', price: 89 },
  { name: 'Linen Bolster Cushion', cat: 'Bedding', price: 35 },
  { name: 'Washed Linen Sheet Set', cat: 'Bedding', price: 149 },
  { name: 'Oak Dining Chair', cat: 'Chairs', price: 219 },
  { name: 'Oak Side Table', cat: 'Tables', price: 179 },
  { name: 'Oak Bench, 140 cm', cat: 'Benches', price: 249 },
  { name: 'Oak Desk Lamp', cat: 'Lighting', price: 95 },
  { name: 'Steel Frame Mirror', cat: 'Living', price: 139 },
  { name: 'Wool Throw — Fjord', cat: 'Textiles', price: 79 },
  { name: 'Ceramic Carafe Set', cat: 'Kitchen', price: 59 },
  { name: 'Paper Pendant Light', cat: 'Lighting', price: 115 },
  { name: 'Cork Stool, Low', cat: 'Stools', price: 69 },
  { name: 'Rattan Laundry Basket', cat: 'Storage', price: 45 },
];

const field = document.querySelector('[data-field]');
const panel = document.querySelector('[data-panel]');
const list = document.querySelector('[data-list]');
const count = document.querySelector('[data-count]');

let rows = [];
let current = null;

const escapeHtml = (str) => str.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

function hitsFor(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits = CATALOGUE.filter((item) => item.name.toLowerCase().includes(q) || item.cat.toLowerCase().includes(q));
  hits.sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
    const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
    return aStarts - bStarts || a.name.localeCompare(b.name);
  });
  return hits.slice(0, 7);
}

function rowHtml(item, q, index) {
  const at = item.name.toLowerCase().indexOf(q);
  let name = escapeHtml(item.name);
  if (at >= 0) {
    const before = escapeHtml(item.name.slice(0, at));
    const hit = escapeHtml(item.name.slice(at, at + q.length));
    const after = escapeHtml(item.name.slice(at + q.length));
    name = `${before}<mark>${hit}</mark>${after}`;
  }
  // Keyboard hint: the first row is always the tentative pick.
  const active = index === 0 ? ' active' : '';
  return `<li class="ta-row${active}"><span class="ta-name">${name}</span><span class="ta-meta">${item.cat} · <b>$${item.price}</b></span></li>`;
}

function render(raw) {
  const q = raw.trim().toLowerCase();
  if (current) current.kill();

  if (!q) {
    // Crisp collapse: rows fold shut one after another, then the dropdown closes.
    if (!rows.length) {
      panel.hidden = true;
      return;
    }
    current = gsap.to(rows, {
      autoAlpha: 0,
      filter: 'blur(6px)',
      y: -6,
      height: 0,
      paddingTop: 0,
      paddingBottom: 0,
      duration: COLLAPSE,
      stagger: 0.03,
      ease: 'power2.in',
      onComplete: () => {
        panel.hidden = true;
        list.innerHTML = '';
        rows = [];
      },
    });
    return;
  }

  const hits = hitsFor(q);
  count.textContent = `${hits.length} piece${hits.length === 1 ? '' : 's'}`;
  list.innerHTML = hits.map((item, index) => rowHtml(item, q, index)).join('');
  panel.hidden = false;
  rows = gsap.utils.toArray('.ta-row', list);

  current = gsap.fromTo(rows, { autoAlpha: 0, filter: `blur(${BLUR_FROM}px)`, y: 10 }, {
    autoAlpha: 1,
    filter: 'blur(0px)',
    y: 0,
    duration: BLUR_IN,
    stagger: STAGGER,
    ease: 'power2.out',
    overwrite: true,
    clearProps: 'filter,transform',
  });
}

field.addEventListener('input', () => render(field.value));
