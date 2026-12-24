// Scratch check: replicate the two retimed timelines and report what each planned capture
// shows across a range of screenshot latencies. Not part of the catalog.

// ---- tally ------------------------------------------------------------------
const LEAD = 0.9, STEP = 0.26, DRAW = 0.15, SLASH = 0.7, SLASH_STEP = 0.8;
const GROUPS = 14, HOLD = 2.4, FADE = 0.9;
const starts = [], durs = [];
let at = LEAD;
for (let g = 0; g < GROUPS; g++) {
  for (let k = 0; k < 4; k++) { starts.push(at); durs.push(DRAW); at += STEP; }
  starts.push(at); durs.push(SLASH); at += SLASH_STEP;
}
const lastEnd = starts[starts.length - 1] + durs[durs.length - 1];
const HOLD_END = lastEnd + HOLD, LOOP = HOLD_END + FADE;
console.log(`tally: strokes=${starts.length} lastEnd=${lastEnd.toFixed(2)} HOLD_END=${HOLD_END.toFixed(2)} LOOP=${LOOP.toFixed(2)}`);

function tallyState(t) {
  let done = 0, drawing = -1, p = 0;
  for (let i = 0; i < starts.length; i++) {
    if (t < starts[i]) break;
    const pp = Math.min(1, (t - starts[i]) / durs[i]);
    if (pp >= 1) done++; else { drawing = i; p = pp; break; }
  }
  const groups = Math.floor(done / 5);
  const inGroup = done % 5;
  let what;
  if (done === 0 && drawing === -1) what = 'blank plaster';
  else if (drawing === 0) what = `first stroke being drawn p=${p.toFixed(2)}`;
  else if (drawing !== -1)
    what = `group ${Math.floor(drawing / 5)}: ${inGroup} stroke(s) down + ${drawing % 5 === 4 ? 'slash' : 'upright'} arriving p=${p.toFixed(2)} (groups fully slashed: ${groups})`;
  else what = `${done} strokes done = ${groups} full + ${inGroup}; slash next at ${starts[Math.floor(done / 5) * 5 + 4]?.toFixed(2)}`;
  const fade = t > HOLD_END ? Math.max(0, 1 - (t - HOLD_END) / FADE) : 1;
  return `${what}${fade < 1 ? ` [fade ${fade.toFixed(2)}]` : ''}`;
}

// ---- modem ------------------------------------------------------------------
const T_TR = 1.05, T_DIAL = 1.45, T_STORM = 1.9, T_LOCK = 2.9, T_DIM = 6.9, MLOOP = 7.4;
const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 12.9898) * 43758.5453);
const burst = (t, hz, duty) => (rnd(Math.floor(t * hz)) < duty ? 1 : 0);
function lampLevel(name, t) {
  if (name === 'MR') return t > 0.08 ? 1 : 0;
  if (name === 'TR') {
    if (t >= T_LOCK) return 1;
    return (t > T_TR + 0.04 && t < T_TR + 0.2) || (t > T_TR + 0.28 && t < T_TR + 0.42)
      || (t > T_STORM + 0.08 && t < T_STORM + 0.24) || (t > T_STORM + 0.32 && t < T_STORM + 0.8) ? 1 : 0;
  }
  if (name === 'AA') {
    if (t >= T_LOCK) return 1;
    return (t > T_DIAL && t < T_DIAL + 0.15) || (t > T_DIAL + 0.21 && t < T_DIAL + 0.37) ? 1 : 0;
  }
  if (name === 'CD') {
    if (t < T_DIAL + 0.1) return 0;
    if (t < T_STORM) return Math.floor((t - T_DIAL) * 3) % 2 === 0 ? 1 : 0;
    return 1;
  }
  if (name === 'RD') {
    if (t < T_STORM) return 0;
    if (t < T_LOCK) {
      return (t > T_STORM + 0.04 && t < T_STORM + 0.2) || (t > T_STORM + 0.28 && t < T_STORM + 0.76)
        || (t > T_STORM + 0.82 && t < T_STORM + 0.98) ? 1 : 0;
    }
    return 1;
  }
  if (name === 'SD') {
    if (t < T_STORM) return 0;
    if (t < T_LOCK) return burst(t, 12, 0.4);
    return 1;
  }
  if (name === 'HS') return t >= T_LOCK ? 1 : 0;
  return 0;
}

// ---- capture model: clock starts at fonts ready (page clock zero = gate zero - ~16ms),
// captured wall time = planned + latency (+16ms rAF offset on the page side, folded in).
const latencies = [40, 100, 170, 260, 360];

console.log('\n-- tally (firstMs 250, stepMs 9250) --');
for (const L of latencies) {
  const wall = (planned) => (planned + L) / 1000;
  const t0 = wall(250), t1 = wall(250 + 9250), t2 = wall(250 + 2 * 9250);
  console.log(`L=${String(L).padStart(3)}ms  f0 t=${t0.toFixed(2)} ${tallyState(t0)}`);
  console.log(`         f1 t=${t1.toFixed(2)} ${tallyState(t1)}`);
  console.log(`         f2 t=${t2.toFixed(2)} ${tallyState(t2)}`);
}

console.log('\n-- modem (firstMs 400, stepMs 1850) --');
for (const L of latencies) {
  const ts = [400 + L, 400 + 1850 + L, 400 + 2 * 1850 + L].map((v) => v / 1000);
  ts.forEach((t, i) => {
    const lit = ['MR', 'TR', 'AA', 'CD', 'RD', 'SD', 'HS'].filter((n) => lampLevel(n, t));
    const shiver = t >= 2.0 && t <= 2.8 ? ` shiver dx=${(0.7 + rnd(Math.floor(t * 24)) * 2.5).toFixed(1)}px` : '';
    const phase = t >= T_LOCK && t < T_DIM ? 'CONNECT' : t >= T_DIM ? 'dim' : t >= T_STORM ? 'storm' : t >= T_DIAL ? 'dial' : 'idle';
    console.log(`L=${String(L).padStart(3)}ms  f${i} t=${t.toFixed(2)} ${phase} lit=[${lit.join(',')}]${shiver}`);
  });
}
