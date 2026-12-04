/**
 * A segmented control whose active pill highlight travels into the clicked tab with a
 * springy elastic overshoot — it arrives past the target, bounces back and settles.
 * The pill's x and width are read off the buttons themselves, so the control tolerates
 * label changes; the panel content swaps with a quick fade while the chart bars pop in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOUNCE = 1.3; // seconds for the pill's springy move, wobble included
const WOBBLE = 0.6; // elastic firmness; smaller is springier
const FADE_OUT = 0.35; // seconds the outgoing panel takes to leave
// ---------------------------------------------------------------------------------------------

const PANELS = [
  {
    id: 'overview',
    stats: [
      { label: 'Monthly revenue', value: '$48.2k', delta: '+6.4%', good: true },
      { label: 'Active seats', value: '1,284', delta: '+91', good: true },
      { label: 'Churn', value: '1.9%', delta: '-0.3 pts', good: true },
    ],
    chart: { title: 'Sessions by channel', bars: [34, 52, 41, 68, 58, 74, 62, 80, 71, 88, 66, 92] },
    side: {
      title: 'Recent activity',
      rows: [
        ['Acme upgraded to Scale', '2m'],
        ['New cohort report ready', '18m'],
        ['Billing sync completed', '1h'],
        ['3 team invites accepted', '3h'],
      ],
    },
  },
  {
    id: 'reports',
    stats: [
      { label: 'Reports run', value: '312', delta: '+28', good: true },
      { label: 'Median build', value: '4.2s', delta: '-0.6s', good: true },
      { label: 'Scheduled', value: '18', delta: '+2', good: true },
    ],
    chart: { title: 'Exports per week', bars: [46, 39, 58, 47, 72, 63, 55, 78, 69, 84, 76, 90] },
    side: {
      title: 'Latest reports',
      rows: [
        ['Retention cohorts, Feb', 'sent'],
        ['Revenue by region', 'sent'],
        ['Churn deep-dive', 'draft'],
        ['Seat utilisation', 'queued'],
      ],
    },
  },
  {
    id: 'alerts',
    stats: [
      { label: 'Open alerts', value: '7', delta: '-3', good: true },
      { label: 'Mean ack time', value: '15m', delta: '+4m', good: false },
      { label: 'Resolved, 30d', value: '42', delta: '+11', good: true },
    ],
    chart: { title: 'Alerts by service', bars: [22, 48, 30, 64, 40, 55, 70, 44, 62, 36, 58, 26] },
    side: {
      title: 'Firing now',
      rows: [
        ['Checkout latency > 800ms', '8m'],
        ['Webhook failures spiking', '22m'],
        ['Disk usage at 91%', '1h'],
        ['Token refresh backlog', '2h'],
      ],
    },
  },
];

const segment = document.querySelector('.segment');
const pill = document.querySelector('.pill');
const stage = document.querySelector('.stage');
const tabs = [...document.querySelectorAll('.tab')];
let current = 0;
let busy = false;

function buildPanel(data) {
  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.dataset.panel = data.id;
  panel.innerHTML = `
    ${data.stats
      .map(
        (stat) => `
      <div class="stat">
        <span>${stat.label}</span>
        <b>${stat.value}<em class="${stat.good ? '' : 'down'}">${stat.delta}</em></b>
      </div>`
      )
      .join('')}
    <div class="card chart">
      <h3>${data.chart.title}</h3>
      <div class="bars">${data.chart.bars.map((h) => `<i style="height: ${h}%"></i>`).join('')}</div>
    </div>
    <aside class="card side">
      <h3>${data.side.title}</h3>
      <ul>${data.side.rows.map(([text, when]) => `<li>${text}<time>${when}</time></li>`).join('')}</ul>
    </aside>`;
  stage.appendChild(panel);
  return panel;
}

const panels = PANELS.map(buildPanel);
panels[0].classList.add('is-active');

function placePill(index, instant) {
  const button = tabs[index];
  const move = { x: button.offsetLeft - 5, width: button.offsetWidth, opacity: 1 };
  if (instant) {
    gsap.killTweensOf(pill);
    gsap.set(pill, move);
  } else {
    gsap.to(pill, { ...move, duration: BOUNCE, ease: `elastic.out(1, ${WOBBLE})`, overwrite: 'auto' });
  }
}

function select(next) {
  if (next === current || busy) return;
  busy = true;
  const out = panels[current];
  const inn = panels[next];
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));

  placePill(next, false);
  gsap.to(out, { autoAlpha: 0, y: -10, duration: FADE_OUT, ease: 'power2.in' });
  gsap.fromTo(inn, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.18, ease: 'power2.out' });
  gsap.fromTo(
    inn.querySelectorAll('.bars i'),
    { scaleY: 0 },
    {
      scaleY: 1,
      duration: 0.8,
      delay: 0.25,
      ease: 'back.out(1.7)',
      stagger: 0.045,
      onComplete: () => {
        busy = false;
      },
    }
  );
}

document.fonts.ready.then(() => placePill(0, true));
window.addEventListener('resize', () => placePill(current, true));
tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
