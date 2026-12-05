/**
 * World clocks: each card keeps a real-time analog dial whose hour, minute and second
 * hands sweep continuously at the city's UTC offset; clicking a card flips it in 3D to
 * a large digital readout, clicking again flips it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.7; // seconds for the analog <-> digital card flip
const CITIES = [
  { name: 'San Francisco', offset: -8 },
  { name: 'Lisbon', offset: 0 },
  { name: 'Tokyo', offset: 9 },
  { name: 'Sydney', offset: 11 },
];
const ACCENT = '#e8b45a';
// ---------------------------------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, '0');
const gmt = (o) => `GMT${o >= 0 ? '+' : ''}${o}`;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const tickLines = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180;
  const major = i % 3 === 0;
  const r1 = major ? 43 : 47.5;
  return `<line x1="${(60 + Math.sin(a) * r1).toFixed(1)}" y1="${(60 - Math.cos(a) * r1).toFixed(1)}" x2="${(60 + Math.sin(a) * 52).toFixed(1)}" y2="${(60 - Math.cos(a) * 52).toFixed(1)}" stroke="rgba(255,255,255,${major ? 0.5 : 0.18})" stroke-width="${major ? 2.4 : 1.3}" />`;
}).join('');

const dialSVG = `
  <svg class="dial" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="56" fill="#0d1117" stroke="rgba(255,255,255,0.1)" />
    ${tickLines}
    <line data-h x1="60" y1="64" x2="60" y2="34" stroke="#e8ecf2" stroke-width="5" stroke-linecap="round" />
    <line data-m x1="60" y1="68" x2="60" y2="24" stroke="#e8ecf2" stroke-width="3" stroke-linecap="round" />
    <line data-s x1="60" y1="72" x2="60" y2="21" stroke="${ACCENT}" stroke-width="1.8" stroke-linecap="round" />
    <circle cx="60" cy="60" r="3.2" fill="${ACCENT}" />
  </svg>`;

const root = document.querySelector('[data-cities]');
const cards = CITIES.map((city) => {
  const btn = document.createElement('button');
  btn.className = 'city-card';
  btn.type = 'button';
  btn.setAttribute('aria-label', `${city.name} — flip between analog and digital`);
  btn.innerHTML = `
    <span class="flip">
      <span class="face front">
        ${dialSVG}
        <span class="city-name">${city.name}</span>
        <span class="city-meta" data-meta>${gmt(city.offset)}</span>
      </span>
      <span class="face back">
        <span class="digits" data-digits>--:--:--</span>
        <span class="date" data-date></span>
        <span class="city-meta">${city.name} · ${gmt(city.offset)}</span>
      </span>
    </span>`;
  root.appendChild(btn);
  return {
    city,
    btn,
    flip: btn.querySelector('.flip'),
    h: btn.querySelector('[data-h]'),
    m: btn.querySelector('[data-m]'),
    s: btn.querySelector('[data-s]'),
    digits: btn.querySelector('[data-digits]'),
    date: btn.querySelector('[data-date]'),
    meta: btn.querySelector('[data-meta]'),
    flipped: false,
  };
});

// Sweep: all hands read off one clock per city, second hand continuous.
gsap.ticker.add(() => {
  const now = Date.now();
  cards.forEach((c) => {
    const d = new Date(now + c.city.offset * 3600e3);
    const sec = d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
    const min = d.getUTCMinutes() + sec / 60;
    const hr = (d.getUTCHours() % 12) + min / 60;
    c.s.setAttribute('transform', `rotate(${(sec * 6).toFixed(2)} 60 60)`);
    c.m.setAttribute('transform', `rotate(${(min * 6).toFixed(2)} 60 60)`);
    c.h.setAttribute('transform', `rotate(${(hr * 30).toFixed(2)} 60 60)`);
    c.digits.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
    c.date.textContent = `${DAYS[d.getUTCDay()]} · ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
    const hours = d.getUTCHours();
    c.meta.textContent = `${gmt(c.city.offset)} · ${hours >= 9 && hours < 18 ? 'office hours' : 'after hours'}`;
  });
});

// Click flips the card between the analog dial and the digital readout.
cards.forEach((c) =>
  c.btn.addEventListener('click', () => {
    c.flipped = !c.flipped;
    gsap.to(c.flip, { rotationY: c.flipped ? 180 : 0, duration: FLIP_DURATION, ease: 'power3.inOut' });
  })
);
