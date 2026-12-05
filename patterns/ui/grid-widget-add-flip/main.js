/**
 * Add a widget to a dashboard grid with a Flip reflow. Flip.getState captures every tile's
 * position before the new widget is inserted mid-grid; Flip.from then flies the displaced
 * tiles to their new slots while the newcomer drops in with a fade-and-rise. Subsequent
 * clicks cycle through a pool of widget templates.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const ADD_DURATION = 1.2; // seconds the reflow takes
const INSERT_AT = 2; // grid slot the new widget is dropped into
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const addBtn = document.querySelector('[data-add]');

const barChart = (values) => `
  <div class="cols viz">${values.map((v) => `<i style="--v: ${v}%"></i>`).join('')}</div>`;

const TEMPLATES = [
  () => `
    <article class="tile wide">
      <header><h3>Weekly revenue</h3><span class="kebab">···</span></header>
      <div class="big">$11,240</div>
      <div class="delta up">▲ 6.2% vs last week</div>
      ${barChart([46, 58, 39, 64, 72, 52, 81])}
    </article>`,
  () => `
    <article class="tile wide">
      <header><h3>Regions</h3><span class="kebab">···</span></header>
      <div class="rows">
        <div class="crow"><span>N. America</span><span class="track"><i style="--v: 86%"></i></span><span class="pct">46%</span></div>
        <div class="crow"><span>Europe</span><span class="track"><i style="--v: 58%"></i></span><span class="pct">31%</span></div>
        <div class="crow"><span>APAC</span><span class="track"><i style="--v: 43%"></i></span><span class="pct">23%</span></div>
      </div>
    </article>`,
  () => `
    <article class="tile wide">
      <header><h3>Alerts</h3><span class="kebab">···</span></header>
      <div class="rows">
        <div class="alert"><i></i><span>Checkout latency above 400 ms for 12 minutes</span></div>
        <div class="alert cool"><i></i><span>Weekly report is ready to review</span></div>
        <div class="alert"><i></i><span>Two seats over the licence limit</span></div>
      </div>
    </article>`,
];

let count = 0;

addBtn.addEventListener('click', () => {
  const state = Flip.getState('.tile');
  const tile = document.createElement('div');
  tile.innerHTML = TEMPLATES[count % TEMPLATES.length]().trim();
  const widget = tile.firstElementChild;
  count += 1;

  grid.insertBefore(widget, grid.children[INSERT_AT] || null);

  // The newcomer fades and rises into its slot while Flip flies the displaced
  // tiles to theirs; tiles stay in the flow so the grid settles without overlaps.
  gsap.fromTo(
    widget,
    { autoAlpha: 0, scale: 0.85, y: 16 },
    { autoAlpha: 1, scale: 1, y: 0, duration: ADD_DURATION * 0.75, ease: 'power2.out' }
  );

  Flip.from(state, {
    duration: ADD_DURATION,
    ease: 'power2.inOut',
  });
});
