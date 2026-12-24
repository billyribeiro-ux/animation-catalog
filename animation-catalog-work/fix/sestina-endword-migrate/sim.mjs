// Scratch check: replicate the sestina render math at the gate's stops.
const WORDS = ['sea', 'wind', 'lantern', 'salt', 'name', 'home'];
const ORDERS = [
  [0, 1, 2, 3, 4, 5],
  [5, 0, 4, 1, 3, 2],
  [2, 5, 3, 0, 1, 4],
];
const ROW_H = 64, WORD_TOP = 12, MIG_LEN = 0.32;
const FLIGHT0 = 0.19, FLIGHT_LEN = 0.36, STAG = 0.06;
const FLIGHT_ORDER = [2, 5, 4, 0, 1, 3];
const SEG = [0, 0.13, 0.13 + MIG_LEN, 0.56, 0.56 + MIG_LEN, 1];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// rough advance widths at italic 600 34px serif (for overlap estimation only)
const W = [52, 68, 122, 50, 78, 74];

const stops = [0, 0.27, 1];
for (const p of stops) {
  let phase;
  if (p < SEG[1]) phase = { type: 's', s: 0 };
  else if (p < SEG[2]) phase = { type: 'm', m: 0, t: (p - SEG[1]) / MIG_LEN };
  else if (p < SEG[3]) phase = { type: 's', s: 1 };
  else if (p < SEG[4]) phase = { type: 'm', m: 1, t: (p - SEG[3]) / MIG_LEN };
  else phase = { type: 's', s: 2 };
  console.log(`\nstop ${p} -> phase ${phase.type}${phase.s ?? phase.m} t=${phase.t?.toFixed(3) ?? '-'}`);
  const boxes = [];
  WORDS.forEach((w, i) => {
    let row, arc = 0, lift = 0, raw = null;
    if (phase.type === 's') row = ORDERS[phase.s].indexOf(i);
    else {
      const fromRow = ORDERS[phase.m].indexOf(i), toRow = ORDERS[phase.m + 1].indexOf(i);
      const dir = toRow > fromRow ? 1 : -1;
      const travel = Math.abs(toRow - fromRow) / 5;
      const f0 = FLIGHT0 + FLIGHT_ORDER.indexOf(i) * STAG;
      raw = clamp((phase.t - f0) / FLIGHT_LEN, 0, 1);
      const fl = ease(raw);
      row = fromRow + (toRow - fromRow) * fl;
      arc = Math.sin(fl * Math.PI) * dir * (14 + travel * 16);
      lift = Math.sin(fl * Math.PI);
      const o = 0.14 + (0.65 - 0.14) * Math.sin(raw * Math.PI);
      if (phase.type === 'm') console.log(`  ${w}: raw ${raw.toFixed(3)} row ${row.toFixed(2)} arc ${arc.toFixed(1)} trail ${o.toFixed(2)}`);
    }
    const yTop = row * ROW_H + WORD_TOP;
    const xR = 1114 + arc; // word right edge in frame px (plate edge 1150)
    const xL = xR - W[i];
    boxes.push({ w, yTop, yBot: yTop + 40, xL, xR });
  });
  // overlap check (line-box level, 40px tall boxes)
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
    const A = boxes[a], B = boxes[b];
    const oy = Math.min(A.yBot, B.yBot) - Math.max(A.yTop, B.yTop);
    const ox = Math.min(A.xR, B.xR) - Math.max(A.xL, B.xL);
    if (oy > 0 && ox > 0) console.log(`  OVERLAP ${A.w}/${B.w}: dx ${ox.toFixed(0)}px dy ${oy.toFixed(0)}px`);
  }
  const right = Math.max(...boxes.map((b) => b.xR));
  console.log(`  right-most word edge x=${right.toFixed(0)} (plate edge 1150)`);
}
