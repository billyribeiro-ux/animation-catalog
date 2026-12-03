/**
 * Ticker title marquee with pointer-set speed.
 *
 * Each row's title is built as a seamless loop of repeated text. While the row is hovered
 * the loop scrolls, and the pointer's horizontal position sets the velocity: dead centre
 * holds a slow drift, the edges run fast, and crossing the middle reverses the direction.
 * Velocity eases toward its target exponentially, so the tempo bends smoothly as the
 * pointer moves. A readout shows the current speed and travel direction.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 430; // px per second at the far edges of the row
const MIN_SPEED_FACTOR = 0.14; // floor on speed while hovered, as a share of MAX_SPEED
const FOLLOW_RATE = 5.5; // per-second exponential rate the velocity closes on its target
const SEPARATOR = '✦';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.session')].map((el) => ({
  el,
  title: el.dataset.title,
  track: el.querySelector('.track'),
  vel: el.querySelector('[data-vel]'),
  arrow: el.querySelector('[data-arrow]'),
  v: 0,
  targetV: 0,
  offset: 0,
  period: 1,
  shown: '',
}));

const build = () => {
  rows.forEach((row) => {
    const text = `${row.title}  ${SEPARATOR}  `;
    const probe = document.createElement('span');
    probe.className = 'probe';
    probe.textContent = text;
    row.track.appendChild(probe);
    const unit = Math.max(60, probe.offsetWidth);
    probe.remove();
    const reps = Math.ceil(row.el.clientWidth / unit) + 2;
    row.track.textContent = text.repeat(reps * 2);
    row.period = Math.max(1, row.track.offsetWidth / 2);
    if (Math.abs(row.offset) > row.period) row.offset %= row.period;
  });
};

rows.forEach((row) => {
  row.el.addEventListener('pointerenter', (event) => {
    const r = row.el.getBoundingClientRect();
    const norm = ((event.clientX - r.left) / r.width) * 2 - 1;
    const factor = Math.max(MIN_SPEED_FACTOR, Math.abs(norm));
    row.targetV = Math.sign(norm || 1) * MAX_SPEED * factor;
  });
  row.el.addEventListener('pointermove', (event) => {
    const r = row.el.getBoundingClientRect();
    const norm = ((event.clientX - r.left) / r.width) * 2 - 1;
    const factor = Math.max(MIN_SPEED_FACTOR, Math.abs(norm));
    row.targetV = Math.sign(norm || 1) * MAX_SPEED * factor;
  });
  row.el.addEventListener('pointerleave', () => {
    row.targetV = 0;
  });
});

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  rows.forEach((row) => {
    row.v += (row.targetV - row.v) * (1 - Math.exp(-dt * FOLLOW_RATE));
    row.offset -= row.v * dt;
    if (row.offset <= -row.period) row.offset += row.period;
    if (row.offset > 0) row.offset -= row.period;
    row.track.style.transform = `translate3d(${row.offset.toFixed(2)}px, 0, 0)`;
    const shown = `${Math.abs(Math.round(row.v))} px/s`;
    if (shown !== row.shown) {
      row.vel.textContent = shown;
      row.arrow.textContent = row.v > 4 ? '←' : row.v < -4 ? '→' : '↔';
      row.shown = shown;
    }
  });
  requestAnimationFrame(tick);
}

document.fonts.ready.then(() => {
  build();
  window.addEventListener('resize', build);
  requestAnimationFrame(tick);
});
