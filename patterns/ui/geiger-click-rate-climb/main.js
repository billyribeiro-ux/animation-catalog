/**
 * Geiger survey meter RK-4. The whole panel is a pure function of the clock: the unit walks
 * toward a source on a fixed schedule, the inverse-square count rate drives the log-scale
 * needle, a seeded Poisson click schedule kicks the needle and flashes the neon lamp, and a
 * bank of dose lamps lights as the integrated count passes thresholds. At the pin the lamps
 * crowd into a steady glow; the panel then resets and the loop starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.6; // seconds in the full loop
const WALK_END = 3.5; // seconds the approach to the source takes
const D_START = 18; // metres from the source at load
const D_END = 0.8; // metres at the closest point
const K_RATE = 486; // inverse-square constant: cps = K_RATE / distance squared
const PIN_CPS = 500; // count rate at which the reading pins
const USV_PER_CPS = 0.127; // dose conversion for the LCD
const KICK_DECAY = 0.11; // seconds a needle twitch takes to decay
const FLASH_DECAY = 0.05; // seconds a neon flash takes to decay
const GLOW_MIN = 0.22; // neon glow floor so the lamp reads at background
const GLOW_RATE = 120; // cps at which the neon reaches full glow
const LAMP_THRESHOLDS = [3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78, 92];
const RESET_AT = 7.0; // seconds into the loop when the panel resets
const SEED = 19; // seed of the click schedule — the same run every time
// ---------------------------------------------------------------------------------------------

const SLOPE = (D_START - D_END) / WALK_END;
const distAt = (t) => Math.max(D_END, D_START - SLOPE * t);
const cpsAt = (t) => {
  const d = distAt(t);
  return K_RATE / (d * d);
};
const PIN_T = (D_START - Math.sqrt(K_RATE / PIN_CPS)) / SLOPE;
const INTEG = K_RATE / SLOPE; // counts picked up per metre of closure
const countsAt = (t) =>
  t <= PIN_T
    ? INTEG * (1 / distAt(t) - 1 / D_START)
    : INTEG * (Math.sqrt(PIN_CPS / K_RATE) - 1 / D_START) + PIN_CPS * (t - PIN_T);

// Seeded click schedule (thinned Poisson), plus one guaranteed early tick for the opening still.
let seed = SEED;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clicks = [];
for (let ct = 0.03; ct < PIN_T; ct += 0.02) {
  if (rand() < Math.min(cpsAt(ct), 60) * 0.02) clicks.push({ t: ct, kick: 3 + rand() * 5 });
}
clicks.push({ t: 0.8, kick: 6.4 });
clicks.sort((a, b) => a.t - b.t);

const needleAngle = (t) => {
  const u = Math.min(cpsAt(t), PIN_CPS) * USV_PER_CPS;
  let a = -75 + 150 * Math.min(1, Math.max(0.04, (Math.log10(u) + 1) / 3));
  for (const c of clicks) {
    const dt = t - c.t;
    if (dt >= 0 && dt < 0.4) a += c.kick * 1.5 * Math.exp(-dt / KICK_DECAY);
  }
  return Math.max(-75, Math.min(75, a));
};

const neonGlow = (t) => {
  let flash = 0;
  for (const c of clicks) {
    const dt = t - c.t;
    if (dt >= 0 && dt < 0.3) flash = Math.max(flash, Math.exp(-dt / FLASH_DECAY));
  }
  const rate = cpsAt(t);
  if (rate >= PIN_CPS) return 1;
  return Math.max(flash, GLOW_MIN + (1 - GLOW_MIN) * Math.min(1, rate / GLOW_RATE));
};

const statusAt = (t) => {
  const r = cpsAt(t);
  return r >= PIN_CPS ? 'OVER RANGE' : r < 3 ? 'BACKGROUND' : r < 60 ? 'ELEVATED' : 'CRITICAL';
};

// --- Build the dial ---
const NS = 'http://www.w3.org/2000/svg';
const CX = 230;
const CY = 285;
const dial = document.getElementById('dial');
const pt = (a, r) => [CX + (r * Math.sin((a * Math.PI) / 180)), CY - (r * Math.cos((a * Math.PI) / 180))];
const make = (name, attrs) => {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};
const angleOf = (u) => -75 + (150 * (Math.log10(u) + 1)) / 3;

dial.appendChild(make('circle', { cx: CX, cy: CY, r: 206, fill: '#e9dfc6' }));
dial.appendChild(make('circle', { cx: CX, cy: CY, r: 206, fill: 'none', stroke: '#241f16', 'stroke-width': 3 }));
const [sx1, sy1] = pt(-75, 197);
const [sx2, sy2] = pt(75, 197);
dial.appendChild(make('path', { d: `M ${sx1} ${sy1} A 197 197 0 0 1 ${sx2} ${sy2}`, fill: 'none', stroke: '#241f16', 'stroke-width': 2 }));
const [rx1, ry1] = pt(angleOf(10), 197);
const [rx2, ry2] = pt(75, 197);
dial.appendChild(make('path', { d: `M ${rx1} ${ry1} A 197 197 0 0 1 ${rx2} ${ry2}`, fill: 'none', stroke: '#c0392b', 'stroke-width': 9 }));
[0.1, 0.3, 1, 3, 10, 30, 100].forEach((u) => {
  const a = angleOf(u);
  const [x1, y1] = pt(a, 175);
  const [x2, y2] = pt(a, 191);
  dial.appendChild(make('line', { x1, y1, x2, y2, stroke: '#241f16', 'stroke-width': 2.5 }));
  const [lx, ly] = pt(a, 155);
  const label = make('text', { x: lx, y: ly + 5, 'text-anchor': 'middle', class: 'dial-label' });
  label.textContent = u < 1 ? u.toFixed(1) : String(u);
  dial.appendChild(label);
});
[0.2, 0.4, 0.5, 0.6, 0.8, 2, 4, 5, 6, 8, 20, 40, 50, 60, 80].forEach((u) => {
  const a = angleOf(u);
  const [x1, y1] = pt(a, 184);
  const [x2, y2] = pt(a, 191);
  dial.appendChild(make('line', { x1, y1, x2, y2, stroke: '#6a5f4c', 'stroke-width': 1.4 }));
});
const unit = make('text', { x: CX, y: 208, 'text-anchor': 'middle', class: 'dial-unit' });
unit.textContent = 'µSv/h';
dial.appendChild(unit);

// --- Panel wiring ---
const bank = document.getElementById('bank');
const bankLamps = [];
LAMP_THRESHOLDS.forEach((_, i) => {
  const lamp = document.createElement('i');
  lamp.style.animationDelay = `${(i * 0.17).toFixed(2)}s`;
  bank.appendChild(lamp);
  bankLamps.push(lamp);
});
const needle = document.getElementById('needle');
const neon = document.getElementById('neon');
const rateEl = document.getElementById('rateVal');
const distEl = document.getElementById('distVal');
const statusEl = document.getElementById('statusVal');
const overLamp = document.getElementById('overLamp');

const seen = {};
const put = (el, key, val) => {
  if (seen[key] !== val) {
    seen[key] = val;
    el.textContent = val;
  }
};
const lampsLit = (t) => {
  const c = countsAt(t);
  let lit = 0;
  while (lit < LAMP_THRESHOLDS.length && c >= LAMP_THRESHOLDS[lit]) lit++;
  return lit;
};

function render(nowMs) {
  const t = Math.max(0, nowMs / 1000) % LOOP;
  const resetting = t >= RESET_AT;
  const pinned = !resetting && cpsAt(t) >= PIN_CPS;

  let a = needleAngle(t);
  if (resetting) a += (-62 - a) * Math.min(1, (t - RESET_AT) / 0.5);
  needle.setAttribute('transform', `rotate(${a.toFixed(2)} ${CX} ${CY})`);

  const g = resetting ? 0.12 : neonGlow(t);
  neon.style.opacity = g.toFixed(3);
  neon.style.boxShadow = `0 0 ${(4 + 30 * g).toFixed(1)}px rgba(255, 149, 61, ${(0.2 + 0.8 * g).toFixed(3)})`;

  let lit = lampsLit(resetting ? RESET_AT : t);
  if (resetting) lit = Math.round(lit * Math.max(0, 1 - (t - RESET_AT) / 0.45));
  bankLamps.forEach((lamp, i) => {
    const on = i < lit;
    if (on !== lamp._on) {
      lamp._on = on;
      lamp.classList.toggle('on', on);
    }
  });

  const u = Math.min(cpsAt(t), PIN_CPS) * USV_PER_CPS;
  put(rateEl, 'rate', u.toFixed(2));
  put(distEl, 'dist', `SRC ${distAt(t).toFixed(1)} m`);
  put(statusEl, 'status', resetting ? 'STANDBY' : statusAt(t));
  if (pinned !== overLamp._on) {
    overLamp._on = pinned;
    overLamp.classList.toggle('on', pinned);
  }

  requestAnimationFrame(render);
}
requestAnimationFrame(render);
