/**
 * Todo row with a drawn strikethrough.
 *
 * Checking a task fills its round checkbox, draws a small SVG tick, then sweeps a horizontal
 * line across the wording while the text and its tag dim — a slow, deliberate pair of moves
 * rather than an instant state flip. Unchecking plays the whole sequence backwards. The
 * header counter and its progress meter follow the done count.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_DURATION = 1.5; // seconds the line takes to sweep the text
const DIM_OPACITY = 0.42; // how far the wording dims once done
const DIM_DURATION = 1.6; // seconds of the dim
const DIM_DELAY = 0.3; // seconds the dim waits for the strike to lead
const METER_DURATION = 1.1; // seconds the progress meter takes to grow
// ---------------------------------------------------------------------------------------------

const TASKS = [
  { id: 'fig', text: 'Water the fig', tag: 'Errand', done: true },
  { id: 'mail', text: 'Reply to Atelier mail', tag: 'Admin', done: true },
  { id: 'cleaning', text: 'Collect dry cleaning', tag: 'Errand', done: true },
  { id: 'keynote', text: 'Draft the keynote outline', tag: 'Deep work', done: false },
  { id: 'studio', text: 'Book studio for Monday', tag: 'Admin', done: false },
  { id: 'proofs', text: 'Print lookbook proofs', tag: 'Studio', done: false },
  { id: 'framer', text: 'Call the framer about glass', tag: 'Errand', done: false },
];

const CB_SVG = `
  <svg viewBox="0 0 22 22" aria-hidden="true">
    <circle class="c-ring" cx="11" cy="11" r="9" fill="none" stroke="#b4ac97" stroke-width="1.6" />
    <circle class="c-fill" cx="11" cy="11" r="9" fill="#c14b21" opacity="0" />
    <path class="c-tick" d="M6.8 11.5 L10 14.6 L15.3 8.1" fill="none" stroke="#fbfaf5" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;

const list = document.querySelector('[data-tasks]');
const doneEl = document.querySelector('[data-done]');
const meterFill = document.querySelector('[data-meter]');

const units = [];

TASKS.forEach((task) => {
  const li = document.createElement('li');
  li.className = 'task' + (task.done ? ' is-done' : '');
  li.dataset.id = task.id;
  li.innerHTML = `<button class="check" aria-label="Toggle task: ${task.text}">${CB_SVG}</button><div class="label"><span class="text">${task.text}</span><span class="strike"></span></div><span class="tag">${task.tag}</span>`;
  list.appendChild(li);

  const unit = {
    row: li,
    done: task.done,
    checkBtn: li.querySelector('.check'),
    ring: li.querySelector('.c-ring'),
    fill: li.querySelector('.c-fill'),
    tick: li.querySelector('.c-tick'),
    strike: li.querySelector('.strike'),
    text: li.querySelector('.text'),
    tag: li.querySelector('.tag'),
    len: 0,
  };
  unit.len = unit.tick.getTotalLength();
  unit.tick.setAttribute('stroke-dasharray', String(unit.len));
  unit.tick.setAttribute('stroke-dashoffset', task.done ? '0' : String(unit.len));
  if (task.done) {
    unit.fill.setAttribute('opacity', '1');
    unit.ring.setAttribute('stroke', '#c14b21');
    unit.text.style.opacity = String(DIM_OPACITY);
    unit.tag.style.opacity = '0.4';
  }
  units.push(unit);
  unit.checkBtn.addEventListener('click', () => toggle(unit));
});

function updateProgress() {
  const done = units.filter((unit) => unit.done).length;
  doneEl.textContent = String(done);
  gsap.to(meterFill, { width: `${((done / units.length) * 100).toFixed(2)}%`, duration: METER_DURATION, ease: 'power3.out' });
  gsap.fromTo(
    doneEl,
    { yPercent: -75, autoAlpha: 0 },
    { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', overwrite: 'auto' }
  );
}

const WASH = 'rgba(193, 75, 33, 0.12)'; // completion wash that fades from the row

function toggle(unit) {
  const on = !unit.done;
  unit.done = on;
  unit.row.classList.toggle('is-done', on);
  gsap.fromTo(
    unit.row,
    { backgroundColor: WASH },
    { backgroundColor: 'rgba(193, 75, 33, 0)', duration: 1.4, ease: 'power2.out', clearProps: 'backgroundColor' }
  );
  gsap.to(unit.fill, { opacity: on ? 1 : 0, duration: 0.25, ease: 'power1.out' });
  gsap.to(unit.tick, { attr: { 'stroke-dashoffset': on ? 0 : unit.len }, duration: 0.45, ease: 'power2.out' });
  gsap.to(unit.ring, { stroke: on ? '#c14b21' : '#b4ac97', duration: 0.25 });
  gsap.fromTo(
    unit.checkBtn,
    { scale: 0.85 },
    { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)', overwrite: 'auto', immediateRender: false }
  );
  gsap.to(unit.strike, { scaleX: on ? 1 : 0, duration: STRIKE_DURATION, ease: 'power2.inOut' });
  gsap.to(unit.text, {
    opacity: on ? DIM_OPACITY : 1,
    duration: DIM_DURATION,
    delay: on ? DIM_DELAY : 0,
    ease: 'power2.inOut',
  });
  gsap.to(unit.tag, { opacity: on ? 0.4 : 1, duration: 0.7, delay: on ? DIM_DELAY : 0 });
  updateProgress();
}

updateProgress();
