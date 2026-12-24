// Scratch check: where does each red cell sit at the three capture times?
const LOOP = 12;
const OFFSETS = [0, 0.12, 0.26, 0.42, 0.6, 0.8, 1.05, 1.4, 1.9, 2.6];
const LEAD = 1.0;
const B = [0, 1.6, 4.2, 5.1, 6.8, 7.4, 10.6, 12];
const SPACING = 1.2; // old uniform spacing, for comparison only
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const w = 1280, u = 1;
const mx = w * 0.3, ex = w * 0.72;

function stageOf(ph) { for (let k = 6; k >= 0; k--) if (ph >= B[k]) return k; return 0; }

function cellState(i, T) {
  const ph = ((T + LEAD - OFFSETS[i]) % LOOP + LOOP) % LOOP;
  const k = stageOf(ph);
  const e = (ph - B[k]) / (B[k + 1] - B[k]);
  let x = 0, fold = 0, yOff = 0;
  if (k === 0) x = lerp(-80 * u, mx - 330 * u, 1 - (1 - e) * (1 - e));
  else if (k === 1) x = mx - 330 * u + 290 * u * ease(e);
  else if (k === 2) { x = lerp(mx - 40 * u, mx + 30 * u, ease(e)); fold = ease(e); }
  else if (k === 3) { x = lerp(mx + 30 * u, ex + 26 * u, ease(e)); fold = 1; }
  else if (k === 4) { x = lerp(ex + 26 * u, ex + 85 * u, e); fold = 1 - e; }
  else if (k === 5) { x = lerp(ex + 85 * u, w + 40 * u, Math.pow(e, 0.6)); yOff = 20; }
  else x = w + 160 * u;
  return { k, ph: +ph.toFixed(2), x: Math.round(x), fold: +fold.toFixed(2) };
}

for (const T of [2.6, 4.6, 6.6]) {
  console.log(`\n=== capture T=${T}s  (tube ${Math.round(mx)}..${Math.round(ex)}) ===`);
  let transit = 0, queued = 0;
  for (let i = 0; i < 10; i++) {
    const st = cellState(i, T);
    if (st.k >= 2 && st.k <= 4) transit++;
    else if (st.k <= 1) queued++;
    console.log(`cell${i} k=${st.k} ph=${st.ph} x=${st.x} fold=${st.fold}`);
  }
  console.log(`chip: transit=${transit} queued=${queued}`);
}
