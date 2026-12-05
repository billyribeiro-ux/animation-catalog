/**
 * Neon sign power-on. Scroll progress moves a threshold along the eight tubes; a letter that
 * crosses it catches with a short flicker (a decaying oscillation, so the sign settles once
 * the scroll stops), then burns steadily. The word halos strengthen as their tubes catch, a
 * sub-line buzzes on near the end, and a small mains readout reports ignition.
 */
// --- Tunables ---------------------------------------------------------------------------------
const IGNITE_START = 0.1; // progress where the first tube catches
const IGNITE_SPAN = 0.64; // progress span across which the eight tubes catch
const SUB_AT = 0.84; // progress where the sub-line buzzes on
const FLICKER_TIME = 1.1; // seconds of flicker after a tube catches
const TRACK_VH = 640; // scroll track height in viewport heights
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const letters = [...document.querySelectorAll('.row span')];
const subline = document.querySelector('[data-subline]');
const halos = {
  pink: document.querySelector('[data-halo="pink"]'),
  cyan: document.querySelector('[data-halo="cyan"]'),
};
const tubes = document.querySelector('[data-tubes]');

const n = letters.length;
const threshold = (i) => IGNITE_START + ((i + 0.5) / n) * IGNITE_SPAN;
const state = letters.map((el, i) => ({ el, t: threshold(i), lit: false, at: 0, group: el.classList.contains('pink') ? 'pink' : 'cyan' }));
const subState = { lit: false, at: 0 };

function progress() {
  const rect = track.getBoundingClientRect();
  const span = track.offsetHeight - window.innerHeight;
  return span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
}

function frame(now) {
  const p = progress();

  let pinkLit = 0;
  let cyanLit = 0;
  for (const st of state) {
    const on = p > st.t;
    if (on && !st.lit) {
      st.lit = true;
      st.at = now;
      st.el.classList.add('lit');
    } else if (!on && st.lit) {
      st.lit = false;
      st.el.classList.remove('lit');
    }
    const age = (now - st.at) / 1000;
    const flick = st.lit && age < FLICKER_TIME
      ? (0.5 + 0.5 * Math.sin(age * 63 + st.t * 40)) * Math.exp(-age * 3.4)
      : 0;
    // a tube sputters dimly just before its threshold arrives
    const pre = st.lit ? 0 : Math.max(0, 1 - (st.t - p) / 0.05);
    st.el.style.opacity = st.lit
      ? (1 - flick * 0.9).toFixed(3)
      : (pre * (0.4 + 0.3 * Math.sin(now * 0.045 + st.t * 50))).toFixed(3);
    if (st.lit) st.group === 'pink' ? pinkLit++ : cyanLit++;
  }

  const subOn = p > SUB_AT;
  if (subOn && !subState.lit) {
    subState.lit = true;
    subState.at = now;
    subline.classList.add('lit');
  } else if (!subOn && subState.lit) {
    subState.lit = false;
    subline.classList.remove('lit');
  }
  const subAge = (now - subState.at) / 1000;
  const subFlick = subState.lit && subAge < FLICKER_TIME
    ? (0.5 + 0.5 * Math.sin(subAge * 55)) * Math.exp(-subAge * 3.2)
    : 0;
  subline.style.opacity = subState.lit ? (1 - subFlick * 0.8).toFixed(3) : '0.14';

  const nHalf = n / 2;
  halos.pink.style.opacity = (pinkLit / nHalf).toFixed(3);
  halos.cyan.style.opacity = (cyanLit / nHalf).toFixed(3);
  tubes.textContent = `tubes ${pinkLit + cyanLit}/${n}`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
