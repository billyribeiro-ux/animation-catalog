// Parametric projection checks for the red-giant fix. No image reading: pure math from main.js constants.
const SWELL = [[0, 1.5], [1.0, 1.7], [1.25, 2.95], [1.45, 3.63], [2.0, 3.7], [2.45, 4.15]];
const ORBITS = [1.8, 2.35, 3.0, 3.75], PR = [0.10, 0.12, 0.13, 0.11];
const PW = [2.6, 2.0, 1.55, 1.2], PTH0 = [2.1, 4.4, 0.8, -1.36];
const BREAKUP = 0.08, TAIL_GAP = 0.5;
const G = { a: 5.8, r: 0.45, w: 0.15, th0: 1.84 };
const MOONS = [{ a: 0.85, r: 0.09, w: 4.4, th0: 0.6 }, { a: 1.25, r: 0.07, w: 2.9, th0: -1.18 }];
const CAM = { pos: [0, 5.2, 15.5], look: [-3.9, 0, 0], fov: 42 };
const X_MAX = 493; // right edge of chips/ledger column
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2*u); };
function keyEval(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i]; const [t1, v1] = keys[i + 1];
    if (t < t1) { const u = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * (u * u * (3 - 2 * u)); }
  }
  return keys[keys.length - 1][1];
}
const radiusAt = (t) => keyEval(SWELL, t);
const P = ORBITS.map((a, i) => {
  let tEng = 99, tIgn = 99;
  for (let t = 0; t < 4; t += 0.004) {
    if (tIgn === 99 && radiusAt(t) >= a - PR[i] - TAIL_GAP) tIgn = t;
    if (radiusAt(t) >= a - PR[i] * 0.4) { tEng = t; break; }
  }
  return { i, a, r: PR[i], w: PW[i], th0: PTH0[i], tEng, tIgn };
});
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = (a) => { const l = Math.hypot(...a); return [a[0]/l, a[1]/l, a[2]/l]; };
function camAt(t) {
  return [CAM.pos[0] + Math.sin(t*0.11)*0.35, CAM.pos[1] + Math.sin(t*0.07)*0.22, CAM.pos[2]];
}
function proj(P3, t) {
  const C = camAt(t);
  const f = norm(sub(CAM.look, C));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const v = sub(P3, C);
  const zf = dot(v, f);
  if (zf <= 0.1) return null;
  const tY = Math.tan(CAM.fov * Math.PI / 360), aspect = 16/9;
  return {
    x: 640 + (dot(v, r) / zf / tY / aspect) * 640,
    y: 360 - (dot(v, u) / zf / tY) * 360,
    scale: 640 / (tY * aspect * zf),
    zf,
  };
}
function occluded(P3, t, R) { // ray-sphere: is P behind the front surface of sphere radius R at origin?
  const C = camAt(t);
  const dir = norm(sub(P3, C));
  const oc = sub([0, 0, 0], C);
  const tca = dot(oc, dir);
  if (tca < 0) return false;
  const d2 = dot(oc, oc) - tca * tca;
  if (d2 > R * R) return false;
  const t0 = tca - Math.sqrt(R * R - d2);
  return Math.hypot(...sub(P3, C)) > t0;
}
const posAt = (a, w, th0, t) => { const th = th0 + w * t; return [Math.cos(th)*a, 0, Math.sin(th)*a]; };
const fmt = (n) => (n === null ? '  off ' : `${Math.round(n.x).toString().padStart(4)},${Math.round(n.y).toString().padStart(4)}`);
const stops = [0.45, 0.7, 0.9, 1.3, 1.45, 1.6, 1.82, 1.9, 2.4, 2.6, 2.8, 3.0];
for (const t of stops) {
  const r = radiusAt(t);
  const sc = proj([0, 0, 0], t);
  const angR = Math.asin(Math.min(1, r / Math.hypot(...camAt(t))));
  const pxR = Math.tan(angR) / Math.tan(CAM.fov * Math.PI / 360) * 360;
  const n = P.reduce((s, p) => s + (t >= p.tEng ? 1 : 0), 0);
  console.log(`\n=== t=${t}  r=${r.toFixed(3)} (${(r/1.5).toFixed(2)} xSun)  engulfed=${n}  star@${fmt(sc)} R=${Math.round(pxR)}px`);
  for (const p of P) {
    const alive = t < p.tEng;
    const pos = posAt(p.a, p.w, p.th0, t);
    const pr = proj(pos, t);
    const gap = p.a - r - p.r;
    const tail = alive ? Math.pow(clamp01(1 - gap / TAIL_GAP), 1.3) : 0;
    const kEnd = p.tEng + 0.35 - p.tIgn;
    const k = clamp01((t - p.tIgn) / kEnd);
    const bf = (t >= p.tIgn && t <= p.tEng + 0.35) ? Math.pow(1 - k, 1.2) : 0;
    const occ = alive ? occluded(pos, t, r) : '-';
    const shrink = alive && t >= p.tEng - BREAKUP ? Math.max(0.02, 1 - (t - (p.tEng - BREAKUP)) / BREAKUP) : (alive ? 1 : 0);
    console.log(`  P${p.i+1} alive=${alive?1:0} occ=${occ} shrink=${shrink.toFixed(2)} gap=${gap.toFixed(3)} tail=${tail.toFixed(2)} burstF=${bf.toFixed(2)} @${fmt(pr)} status=${t>=p.tEng?'ENGULFED':t>=p.tEng-BREAKUP?'ENGULFING':'IN ORBIT'}`);
  }
  const gp = proj(posAt(G.a, G.w, G.th0, t), t);
  const gOcc = occluded(posAt(G.a, G.w, G.th0, t), t, r);
  const gpx = G.r * gp.scale;
  const gL = gp.x - gpx, gR = gp.x + gpx, gT = gp.y - gpx, gB = gp.y + gpx;
  console.log(`  GIANT occ=${gOcc?1:0} @${fmt(gp)} rpx=${Math.round(gpx)} span x[${Math.round(gL)},${Math.round(gR)}] y[${Math.round(gT)},${Math.round(gB)}] gapToReadouts=${Math.round(gL - X_MAX)}px frameMargins L${Math.round(gL)} R${Math.round(1280-gR)} T${Math.round(gT)} B${Math.round(720-gB)}`);
  MOONS.forEach((m, j) => {
    const th = m.th0 + m.w * t;
    const [gx, , gz] = posAt(G.a, G.w, G.th0, t);
    const mp = proj([gx + Math.cos(th)*m.a, 0.05*Math.sin(th*1.7), gz + Math.sin(th)*m.a], t);
    if (!mp) { console.log(`  MOON${j+1} OFF-FRONT`); return; }
    const mpx = m.r * mp.scale + 3;
    const occ = occluded([gx + Math.cos(th)*m.a, 0, gz + Math.sin(th)*m.a], t, r);
    console.log(`  MOON${j+1} occ=${occ?1:0} @${fmt(mp)} gapToReadouts=${Math.round(mp.x - mpx - X_MAX)}px frameMargins L${Math.round(mp.x-mpx)} R${Math.round(1280-(mp.x+mpx))} T${Math.round(mp.y-mpx)} B${Math.round(720-(mp.y+mpx))}`);
  });
  // belt: sample bands + fringe
  let minX = 1e9, onGiant = 0, leftOfCopy = 0, minFR = 1e9;
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 115; k++) {
      const h = (s) => { const x = Math.sin(s * 127.1 + 0.7) * 43758.5453; return x - Math.floor(x); };
      const ang = h(k * 1.7 + i * 13.7) * Math.PI * 2;
      const rad = ORBITS[i] + (h(k * 2.9 + i) - 0.5) * 0.74;
      const bp = proj([Math.cos(ang) * rad, (h(k * 3.3 + i) - 0.5) * 0.34, Math.sin(ang) * rad], t);
      if (!bp) continue;
      minX = Math.min(minX, bp.x);
      if (bp.x < X_MAX) leftOfCopy++;
      const dd = Math.hypot(bp.x - gp.x, bp.y - gp.y);
      if (dd < gpx + 2) onGiant++;
    }
  }
  for (let k = 0; k < 130; k++) {
    const h = (s) => { const x = Math.sin(s * 127.1 + 0.7) * 43758.5453; return x - Math.floor(x); };
    const ang = h(k * 1.7 + 9 * 13.7) * Math.PI * 2;
    const rad = 4.28 + h(k * 2.9 + 9) * 0.44;
    const bp = proj([Math.cos(ang) * rad, (h(k * 3.3 + 9) - 0.5) * 0.34, Math.sin(ang) * rad], t);
    if (!bp) continue;
    minX = Math.min(minX, bp.x); minFR = Math.min(minFR, bp.x);
    if (bp.x < X_MAX) leftOfCopy++;
    const dd = Math.hypot(bp.x - gp.x, bp.y - gp.y);
    if (dd < gpx + 2) onGiant++;
  }
  console.log(`  BELT minX=${Math.round(minX)} leftOfCopy=${leftOfCopy} ptsOnGiant=${onGiant}`);
}
