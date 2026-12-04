/**
 * Gear train mesh rotate: three line-art gears sit in a meshed train across the page.
 * Clicking a gear throws the train — the wheels spin in meshed ratio while the old view is
 * advanced out and the new one fed in by their teeth, quantised to the tooth pitch so the
 * page lands in jumps. Afterwards the train idles slowly, still meshed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MODULE = 13; // gear module: pitch radius = MODULE * teeth / 2
const DRIVE_THETA = 420; // degrees the driver turns per throw
const DRIVE_SECONDS = 2.1; // duration of one throw
const STEP_COUNT = 30; // tooth engagements the web advances in
const IDLE_SECONDS = 46; // seconds per driver revolution while idling
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const train = document.querySelector('[data-train]');
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};

const INK = '#2f2a20';
const GEARS = [
  { teeth: 24, cx: 640, cy: 620, spin: 8 },
  { teeth: 18, cx: 891, cy: 513, spin: -12 },
  { teeth: 28, cx: 1120, cy: 321, spin: 5 },
];
// Correct mesh distances from the module, so the wheels read as engaged.
GEARS[1].cx = Math.round(GEARS[0].cx + (MODULE * (GEARS[0].teeth + GEARS[1].teeth)) / 2 * Math.cos(-0.4));
GEARS[1].cy = Math.round(GEARS[0].cy + (MODULE * (GEARS[0].teeth + GEARS[1].teeth)) / 2 * Math.sin(-0.4));
GEARS[2].cx = Math.round(GEARS[1].cx + (MODULE * (GEARS[1].teeth + GEARS[2].teeth)) / 2 * Math.cos(-1.0));
GEARS[2].cy = Math.round(GEARS[1].cy + (MODULE * (GEARS[1].teeth + GEARS[2].teeth)) / 2 * Math.sin(-1.0));

function polar(cx, cy, r, a) {
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}

// Straight-flank spur gear outline: root arc, flank, tip arc, flank, per tooth.
function gearPath(cx, cy, teeth, rp) {
  const rt = rp + MODULE * 0.72;
  const rr = rp - MODULE * 0.9;
  const step = (Math.PI * 2) / teeth;
  let d = '';
  const arc = (r, a) => {
    const [x, y] = polar(cx, cy, r, a);
    d += `A ${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} `;
  };
  const flank = (r, a) => {
    const [x, y] = polar(cx, cy, r, a);
    d += `L ${x.toFixed(1)} ${y.toFixed(1)} `;
  };
  const [x0, y0] = polar(cx, cy, rr, 0);
  d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} `;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    arc(rr, a + step * 0.22);
    flank(rt, a + step * 0.36);
    arc(rt, a + step * 0.64);
    flank(rr, a + step * 0.78);
  }
  return d + 'Z';
}

const clickTargets = [];
const gearEls = GEARS.map((gear, index) => {
  const rp = (MODULE * gear.teeth) / 2;
  // The rotor turns and carries the outline, rim and spokes. The click group holds the ring,
  // hub and a hit disc and never transforms: a click target whose box keeps rotating can
  // never pass Playwright's stability check, so the pointer lands on this static group.
  const g = document.createElementNS(NS, 'g');
  const click = document.createElementNS(NS, 'g');
  click.setAttribute('class', 'gear');
  if (index === 0) click.setAttribute('data-gear', 'main');

  const outline = document.createElementNS(NS, 'path');
  outline.setAttribute('d', gearPath(gear.cx, gear.cy, gear.teeth, rp));
  outline.setAttribute('fill', 'none');
  outline.setAttribute('stroke', INK);
  outline.setAttribute('stroke-width', '3');
  g.appendChild(outline);

  const rim = document.createElementNS(NS, 'circle');
  rim.setAttribute('cx', gear.cx);
  rim.setAttribute('cy', gear.cy);
  rim.setAttribute('r', rp - MODULE * 1.6);
  rim.setAttribute('fill', 'none');
  rim.setAttribute('stroke', INK);
  rim.setAttribute('stroke-width', '1.6');
  g.appendChild(rim);

  for (let s = 0; s < 4; s++) {
    const angle = (s / 4) * Math.PI * 2 + 0.4;
    const spoke = document.createElementNS(NS, 'line');
    const [x1, y1] = polar(gear.cx, gear.cy, 34, angle);
    const [x2, y2] = polar(gear.cx, gear.cy, rp - MODULE * 1.7, angle);
    spoke.setAttribute('x1', x1.toFixed(1));
    spoke.setAttribute('y1', y1.toFixed(1));
    spoke.setAttribute('x2', x2.toFixed(1));
    spoke.setAttribute('y2', y2.toFixed(1));
    spoke.setAttribute('stroke', INK);
    spoke.setAttribute('stroke-width', '2');
    g.appendChild(spoke);
  }

  const ring = document.createElementNS(NS, 'circle');
  ring.setAttribute('cx', gear.cx);
  ring.setAttribute('cy', gear.cy);
  ring.setAttribute('r', 34);
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', INK);
  ring.setAttribute('stroke-width', '2');
  click.appendChild(ring);

  const hub = document.createElementNS(NS, 'circle');
  hub.setAttribute('cx', gear.cx);
  hub.setAttribute('cy', gear.cy);
  hub.setAttribute('r', 18);
  hub.setAttribute('fill', '#a33d2a');
  click.appendChild(hub);

  const hit = document.createElementNS(NS, 'circle');
  hit.setAttribute('cx', gear.cx);
  hit.setAttribute('cy', gear.cy);
  hit.setAttribute('r', Math.max(60, rp * 0.55));
  hit.setAttribute('fill', 'none');
  hit.setAttribute('pointer-events', 'all');
  click.appendChild(hit);

  train.appendChild(g);
  train.appendChild(click);
  clickTargets.push(click);
  gsap.set(g, { svgOrigin: `${gear.cx} ${gear.cy}`, rotation: gear.spin });
  return g;
});

// Two glowing marks at the mesh points, lit while the train is turning.
const nips = [
  [(GEARS[0].cx + GEARS[1].cx) / 2, (GEARS[0].cy + GEARS[1].cy) / 2],
  [(GEARS[1].cx + GEARS[2].cx) / 2, (GEARS[1].cy + GEARS[2].cy) / 2],
].map(([x, y]) => {
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  dot.setAttribute('r', 5);
  dot.setAttribute('fill', '#a33d2a');
  dot.setAttribute('opacity', '0');
  train.appendChild(dot);
  return dot;
});

// Driver turns +theta; the idler turns opposite it faster by the teeth ratio; the final
// wheel turns the same way as the driver, slower by the teeth ratio.
const ratios = [1, -GEARS[0].teeth / GEARS[1].teeth, GEARS[0].teeth / GEARS[2].teeth];
const p = { v: 0 };
const setA = gsap.quickSetter(views.a, 'x', 'px');
const setB = gsap.quickSetter(views.b, 'x', 'px');
let thrown = false;
let driving = false;
let idle = [];

function applyWeb() {
  const q = Math.round(p.v * STEP_COUNT) / STEP_COUNT;
  setA(-q * window.innerWidth);
  setB((1 - q) * window.innerWidth);
}

function stopIdle() {
  idle.forEach((tween) => tween.kill());
  idle = [];
}

function startIdle() {
  stopIdle();
  idle = gearEls.map((g, i) =>
    gsap.to(g, { rotation: `+=${(360 * ratios[i]).toFixed(2)}`, duration: IDLE_SECONDS, ease: 'none', repeat: -1 })
  );
}

function throwTrain() {
  if (driving) return;
  driving = true;
  stopIdle();
  const dir = thrown ? -1 : 1;
  const outlines = gearEls.map((g) => g.querySelector('path'));
  gsap.to(outlines, { stroke: '#a33d2a', duration: 0.35, yoyo: true, repeat: 1 });
  gsap.fromTo(nips, { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 2.4, duration: 0.9, ease: 'power2.out', stagger: 0.15, transformOrigin: '50% 50%' });
  gearEls.forEach((g, i) => {
    gsap.to(g, { rotation: `+=${DRIVE_THETA * dir * ratios[i]}`, duration: DRIVE_SECONDS, ease: 'power1.inOut' });
  });
  gsap.to(p, {
    v: thrown ? 0 : 1,
    duration: DRIVE_SECONDS,
    ease: 'power1.inOut',
    onUpdate: applyWeb,
    onComplete() {
      thrown = !thrown;
      driving = false;
      startIdle();
    },
  });
}

clickTargets.forEach((g) => g.addEventListener('click', throwTrain));
applyWeb();
startIdle();
