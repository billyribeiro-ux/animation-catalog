/**
 * Scan-beam search sweep.
 *
 * Each keystroke restarts one sweep: a luminous beam travels down the result list, and a
 * row is judged the moment the beam passes its midpoint — matches light up with the query
 * highlighted, the rest dim. The live match count ticks up as the beam goes, so the list is
 * literally scanned rather than instantly re-sorted.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCAN = 1.5; // seconds for the beam to travel the whole list
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-input]');
const list = document.querySelector('[data-list]');
const rows = [...list.querySelectorAll('[data-row]')];
const beam = document.querySelector('[data-beam]');
const countEl = document.querySelector('[data-count]');
const queryEl = document.querySelector('[data-q]');

let sweep = null;

const escapeHtml = (str) => str.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function judge(y, query) {
  let lit = 0;
  for (const row of rows) {
    const mid = row.offsetTop + row.offsetHeight / 2;
    if (mid > y) break; // beam has not reached this row yet
    const title = row.dataset.title;
    const hit = query !== '' && row.dataset.keys.includes(query);
    row.classList.toggle('is-lit', hit);
    row.classList.toggle('is-dim', !hit);
    const heading = row.querySelector('[data-h]');
    const plain = escapeHtml(title);
    const at = query === '' ? -1 : title.toLowerCase().indexOf(query);
    heading.innerHTML = at < 0 ? plain : `${escapeHtml(title.slice(0, at))}<mark>${escapeHtml(title.slice(at, at + query.length))}</mark>${escapeHtml(title.slice(at + query.length))}`;
    if (hit) lit++;
  }
  countEl.textContent = String(lit);
}

function runSweep() {
  const query = input.value.trim().toLowerCase();
  queryEl.textContent = `“${input.value.trim() || '…'}”`;
  countEl.textContent = '0';

  if (sweep) sweep.kill();
  rows.forEach((row) => {
    row.classList.remove('is-lit', 'is-dim');
    row.querySelector('[data-h]').textContent = row.dataset.title;
  });
  gsap.set(beam, { y: 0, autoAlpha: 1 });

  const travel = { y: 0 };
  sweep = gsap.to(travel, {
    y: list.offsetHeight + 60,
    duration: SCAN,
    ease: EASE,
    onUpdate() {
      gsap.set(beam, { y: travel.y });
      judge(travel.y, query);
    },
    onComplete() {
      gsap.to(beam, { autoAlpha: 0, duration: 0.35, ease: 'power1.out' });
    },
  });
}

input.addEventListener('input', runSweep);
window.addEventListener('resize', () => {
  if (sweep && sweep.isActive()) return;
  gsap.set(beam, { y: 0 });
});
