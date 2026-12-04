/**
 * Dock magnification wave. Each icon reads the pointer's distance from its resting centre
 * and swells along a gaussian bell; the extra width is handed to neighbours as push so the
 * row breathes as one, and a name tag fades in over the peak. Icon states are lerped every
 * frame so the wave keeps travelling briefly after the pointer stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 0.85;    // peak scale gain at the pointer
const FALLOFF = 105; // px of bell width around the pointer
const LIFT = 22;     // px a fully swelled icon lifts
const FOLLOW = 0.22; // lerp per frame toward the target wave
const SIZE = 54;     // px icon tile
// ---------------------------------------------------------------------------------------------

const APPS = [
  {
    name: 'Compass',
    bg: 'linear-gradient(160deg, #69a8ff, #2f6bd8)',
    svg: '<circle cx="24" cy="24" r="16" fill="none" stroke="#fff" stroke-width="3"/><path d="M31 17l-5 11-9 3 5-11Z" fill="#fff"/>',
  },
  {
    name: 'Mail',
    bg: 'linear-gradient(160deg, #54c6eb, #2a7fc9)',
    svg: '<rect x="9" y="15" width="30" height="20" rx="3" fill="#fff"/><path d="M10 17l14 11 14-11" stroke="#2a7fc9" stroke-width="2.5" fill="none"/>',
  },
  {
    name: 'Photos',
    bg: '#fdfdfd',
    svg: '<circle cx="24" cy="16" r="5" fill="#ff5b52"/><circle cx="30" cy="19" r="5" fill="#ff9a4d"/><circle cx="33" cy="25" r="5" fill="#ffd426"/><circle cx="30" cy="31" r="5" fill="#8bd54a"/><circle cx="24" cy="34" r="5" fill="#43b8ff"/><circle cx="18" cy="31" r="5" fill="#7a6bff"/><circle cx="15" cy="25" r="5" fill="#e46bff"/><circle cx="18" cy="19" r="5" fill="#ff7ab2"/><circle cx="24" cy="25" r="4" fill="#fdfdfd"/>',
  },
  {
    name: 'Music',
    bg: 'linear-gradient(160deg, #fc5c7d, #e6316f)',
    svg: '<path d="M20 33V16l13-3.5V29" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="17" cy="33" r="4.5" fill="#fff"/><circle cx="30" cy="29" r="4.5" fill="#fff"/>',
  },
  {
    name: 'Calendar',
    bg: '#f7f7f9',
    svg: '<rect x="8" y="12" width="32" height="27" rx="4" fill="#f2f2f4"/><rect x="8" y="12" width="32" height="9" rx="4" fill="#e8574a"/><rect x="8" y="17" width="32" height="4" fill="#e8574a"/><text x="24" y="35" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#3a3a40">4</text>',
  },
  {
    name: 'Terminal',
    bg: 'linear-gradient(160deg, #3a3f4a, #16181d)',
    svg: '<text x="11" y="31" font-family="monospace" font-size="17" fill="#7ee787">&gt;_</text>',
  },
  {
    name: 'Maps',
    bg: 'linear-gradient(160deg, #7ed491, #37a35c)',
    svg: '<path d="M24 9a9.5 9.5 0 0 1 9.5 9.5C33.5 25 24 37 24 37S14.5 25 14.5 18.5A9.5 9.5 0 0 1 24 9Z" fill="#fff"/><circle cx="24" cy="18.5" r="3.5" fill="#37a35c"/>',
  },
  {
    name: 'Settings',
    bg: 'linear-gradient(160deg, #9aa3ad, #5d666f)',
    svg: '<circle cx="24" cy="24" r="14" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="4.5 6.2"/><circle cx="24" cy="24" r="8" fill="none" stroke="#fff" stroke-width="3.5"/>',
  },
  {
    name: 'Trash',
    bg: 'rgba(255, 255, 255, 0.16)',
    svg: '<path d="M16 17h16l-1.6 20a3 3 0 0 1-3 2.8h-6.8a3 3 0 0 1-3-2.8Z" fill="#e8eaee"/><rect x="13" y="13" width="22" height="3.5" rx="1.75" fill="#e8eaee"/><rect x="21" y="9.5" width="6" height="3" rx="1.5" fill="#e8eaee"/>',
  },
];

const dock = document.querySelector('[data-dock]');
for (const app of APPS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'app';
  b.setAttribute('aria-label', app.name);
  b.style.background = app.bg;
  b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${app.svg}</svg><span class="tip">${app.name}</span>`;
  dock.append(b);
}

const icons = [...dock.querySelectorAll('.app')];
const tips = icons.map((el) => el.querySelector('.tip'));
const state = icons.map(() => ({ s: 1, shift: 0 }));
let centers = [];

function measure() {
  icons.forEach((el) => {
    el.style.transform = 'none';
  });
  centers = icons.map((el) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
  });
}
measure();
window.addEventListener('resize', measure);

let mx = window.innerWidth / 2;
window.addEventListener('pointermove', (event) => {
  mx = event.clientX;
});

function frame() {
  const extras = [];
  const targets = [];
  for (let i = 0; i < icons.length; i++) {
    const t = 1 + AMP * Math.exp(-(((mx - centers[i]) / FALLOFF) ** 2));
    targets.push(t);
    extras.push((t - 1) * SIZE);
  }
  const total = extras.reduce((a, b) => a + b, 0);
  let prefix = 0;
  for (let i = 0; i < icons.length; i++) {
    prefix += extras[i];
    const st = state[i];
    st.s += (targets[i] - st.s) * FOLLOW;
    st.shift += (prefix - extras[i] / 2 - total / 2 - st.shift) * FOLLOW;
    icons[i].style.transform =
      `translate(${st.shift.toFixed(1)}px, ${(-(st.s - 1) * LIFT).toFixed(1)}px) scale(${st.s.toFixed(3)})`;
    tips[i].style.opacity = Math.max(0, Math.min(1, ((st.s - 1) / AMP) * 1.4 - 0.25)).toFixed(2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const timeEl = document.querySelector('[data-time]');
const dateEl = document.querySelector('[data-date]');
const clockEl = document.querySelector('[data-clock]');
function tick() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  timeEl.textContent = `${hh}:${mm}`;
  clockEl.textContent = `${hh}:${mm}`;
  dateEl.textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
tick();
setInterval(tick, 15000);
