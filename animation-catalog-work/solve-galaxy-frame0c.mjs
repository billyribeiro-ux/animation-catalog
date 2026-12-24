import fs from 'node:fs';
// Compare panel placements (stay bottom-left vs move to top-left / bottom-right for stop 0)
// and find the best frame-0 camera for each. Same math as solve-galaxy-frame0.mjs.
const W = 1280, H = 720;
const F = (H / 2) / Math.tan((46 * Math.PI / 180) / 2);
const M = [0, 0.05, 0.5];
const GAL = [
  { c: [-12, 0.8, -5], r: 5.6, tilt: [0.5, 0.15, 0.2] },
  { c: [12, -0.7, 6], r: 4.8, tilt: [0.45, 0.3, -0.2] },
];
const PANELS = {
  'panel stays bottom-left': [64, 325, 470, 677],
  'panel top-left': [64, 36, 470, 388],
  'panel bottom-right': [810, 325, 1216, 677],
};
const READOUT = [1035, 36, 1215, 100];
const EDGE = 60, UI_MARGIN = 10, PAIR_GAP = 12;

function eulerXYZ(t) {
  const [cx, sx] = [Math.cos(t[0]), Math.sin(t[0])];
  const [cy, sy] = [Math.cos(t[1]), Math.sin(t[1])];
  const [cz, sz] = [Math.cos(t[2]), Math.sin(t[2])];
  return [
    cy * cz, sx * sz + cx * sz * sy, cx * sz - sx * sy * cz, 0,
    -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz, 0,
    sy, -sx * cy, cx * cy, 0,
    0, 0, 0, 1,
  ];
}
const applyEuler = (t, v) => {
  const m = eulerXYZ(t);
  return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2], m[1]*v[0]+m[5]*v[1]+m[9]*v[2], m[2]*v[0]+m[6]*v[1]+m[10]*v[2]];
};
const sub = (a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add = (a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const scale = (a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = (a)=>scale(a,1/Math.hypot(...a));
const basis = (cam, tgt) => {
  const z = norm(sub(cam, tgt));
  const x = scale(cross([0,1,0], z), 1/Math.hypot(...cross([0,1,0], z)));
  return { x, y: cross(z, x), z };
};
const project = (P, cam, B) => {
  const v = sub(P, cam);
  const zc = dot(v, B.z);
  return [W/2 + F*dot(v,B.x)/-zc, H/2 - F*dot(v,B.y)/-zc];
};
const N = 192;
const RIMS = GAL.map((g) => {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i/N)*Math.PI*2;
    pts.push(applyEuler(g.tilt, [g.r*Math.cos(t), 0, g.r*Math.sin(t)]));
  }
  return pts;
});
const rimScreen = (gi, cam, B) => RIMS[gi].map((p) => project(add(p, GAL[gi].c), cam, B));
const aabbOf = (pts) => {
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for (const [x,y] of pts){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  return [x0,y0,x1,y1];
};
const pointInPoly = (px, py, poly) => {
  let inside = false;
  for (let i=0, j=poly.length-1; i<poly.length; j=i++) {
    const [xi,yi]=poly[i],[xj,yj]=poly[j];
    if (yi>py!==yj>py && px<((xj-xi)*(py-yi))/(yj-yi)+xi) inside=!inside;
  }
  return inside;
};
const hitsRect = (pts, poly, rect, m) => {
  const [rx0,ry0,rx1,ry1]=[rect[0]-m,rect[1]-m,rect[2]+m,rect[3]+m];
  for (const [x,y] of pts) if (x>rx0&&x<rx1&&y>ry0&&y<ry1) return true;
  for (const [cx,cy] of [[rx0,ry0],[rx1,ry0],[rx1,ry1],[rx0,ry1]]) if (pointInPoly(cx,cy,poly)) return true;
  return false;
};
function evaluate(cam, target, panel, detail=false) {
  const B = basis(cam, target);
  const rims = [rimScreen(0,cam,B), rimScreen(1,cam,B)];
  const boxes = rims.map(aabbOf);
  const out = { ok: true, why: '', score: -1e9, boxes };
  const margins = [];
  for (let i=0;i<2;i++) {
    const [x0,y0,x1,y1] = boxes[i];
    const w = x1-x0, h = y1-y0;
    if (h < 240) { out.ok=false; out.why=`h ${h|0}`; return out; }
    const ratio = Math.min(w,h)/Math.max(w,h);
    if (ratio < 0.42) { out.ok=false; out.why=`ratio ${ratio.toFixed(2)}`; return out; }
    margins.push(x0-EDGE, W-EDGE-x1, y0-EDGE, H-EDGE-y1);
    if (hitsRect(rims[i], rims[i], panel, UI_MARGIN)) { out.ok=false; out.why=`panel`; return out; }
    if (hitsRect(rims[i], rims[i], READOUT, UI_MARGIN)) { out.ok=false; out.why=`readout`; return out; }
  }
  const d = Math.hypot(boxes[0][0]-boxes[1][0], boxes[0][1]-boxes[1][1]);
  if (d < (boxes[0][3]-boxes[0][1])/2 + (boxes[1][3]-boxes[1][1])/2 + PAIR_GAP) { out.ok=false; out.why=`overlap`; return out; }
  const minMargin = Math.min(...margins);
  if (minMargin < 6) { out.ok=false; out.why=`margin ${minMargin.toFixed(1)}`; return out; }
  const minH = Math.min(boxes[0][3]-boxes[0][1], boxes[1][3]-boxes[1][1]);
  out.score = minH*10 + minMargin;
  if (detail) { out.minMargin = minMargin; out.minH = minH; }
  return out;
}
const D2R = Math.PI/180;
const dirOf = (th, ph) => [Math.cos(ph)*Math.cos(th), Math.sin(ph), Math.cos(ph)*Math.sin(th)];
for (const [name, panel] of [['panel stays bottom-left', PANELS['panel stays bottom-left']]]) {
  let best = null;
  const tryCfg = (cam, target) => {
    if (dot(sub(cam,M),sub(cam,M)) < 22*22) return;
    const r = evaluate(cam, target, panel, true);
    if (r.ok && (!best || r.score > best.r.score)) best = { cam:[...cam], target:[...target], r };
  };
  for (let rho=27; rho<=42; rho+=0.75)
    for (let th=0; th<360; th+=6)
      for (let ph=-15; ph<=72; ph+=6)
        for (let ox=-6; ox<=6; ox+=1)
          for (let oy=-4; oy<=4; oy+=1)
            tryCfg(add(M, scale(dirOf(th*D2R, ph*D2R), rho)), add(M,[ox,oy,0]));
  if (!best) { console.log(`${name}: NO FEASIBLE`); continue; }
  let cur = best;
  for (let radius=2.5, iter=0; iter<6000; iter++) {
    if (iter%1000===999) radius=Math.max(0.03, radius/2);
    const cam = add(cur.cam, [(Math.random()-0.5)*radius, (Math.random()-0.5)*radius, (Math.random()-0.5)*radius]);
    const target = add(cur.target, [(Math.random()-0.5)*radius*0.5, (Math.random()-0.5)*radius*0.5, 0]);
    const r = evaluate(cam, target, panel, true);
    if (r.ok && r.score >= cur.r.score) cur = { cam, target, r };
  }
  best = cur;
  const { cam, target, r } = best;
  const B = basis(cam, target);
  const ca = project(GAL[0].c, cam, B), cb = project(GAL[1].c, cam, B);
  console.log(`\n== ${name}`);
  console.log(`minH ${r.minH|0}px  minMargin ${r.minMargin.toFixed(1)}px  score ${r.score.toFixed(0)}`);
  console.log(`camera pos [${cam.map(v=>v.toFixed(2)).join(', ')}]  target [${target.map(v=>v.toFixed(2)).join(', ')}]`);
  console.log(`A core (${ca[0]|0},${ca[1]|0}) box [${r.boxes[0].map(v=>v|0).join(', ')}]`);
  console.log(`B core (${cb[0]|0},${cb[1]|0}) box [${r.boxes[1].map(v=>v|0).join(', ')}]`);
  console.log(`offsets: pos (${(cam[0]+7.4).toFixed(2)}, ${(cam[1]-14.2).toFixed(2)}, ${(cam[2]-23).toFixed(2)}) tgt (${target[0].toFixed(2)}, ${(target[1]-0.2).toFixed(2)}, ${target[2].toFixed(2)})`);
}
