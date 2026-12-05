/**
 * Fuse burn cue. A winding fuse spirals inward toward a launch badge. Scroll progress burns
 * the cord: the burnt stretch turns orange behind a spark that rides the path tip, and when
 * the burn reaches the badge the finale bursts open — rays, rings and hot tips, all driven
 * deterministically from progress so the scene is scrubbable both ways.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TURNS = 2.5;        // spirals the fuse wraps around the badge
const BURN_END = 0.92;    // progress at which the burn reaches the badge
const BURST_SPAN = 0.08;  // progress the burst takes to bloom after the burn lands
const RAYS = 16;          // rays in the finale
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('[data-svg]');
const readout = document.querySelector('[data-readout]');
const NS = 'http://www.w3.org/2000/svg';
const make = (name, attrs) => {
  const node = document.createElementNS(NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - (1 - x) ** 3;

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const RAY_COLORS = ['#ffb45e', '#ff5a1f', '#8fd0ff', '#f4f1ea'];
let route, routeLen, burnPath, glowPath, tip, sparks, rays, tips, ring1, ring2, badge, star, badgeRing;
let cx = 0;
let cy = 0;

function starPath(x, y, r) {
  const pts = [
    [0, -1], [0.24, -0.24], [1, 0], [0.24, 0.24],
    [0, 1], [-0.24, 0.24], [-1, 0], [-0.24, -0.24],
  ];
  return pts.map((pt, i) => (i ? 'L' : 'M') + (x + pt[0] * r).toFixed(1) + ' ' + (y + pt[1] * r).toFixed(1)).join(' ') + ' Z';
}

function build() {
  svg.innerHTML = '';
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);

  for (let i = 0; i < 60; i++) {
    svg.append(
      make('circle', {
        cx: (rand() * w).toFixed(1),
        cy: (rand() * h).toFixed(1),
        r: (0.6 + rand() * 0.9).toFixed(2),
        fill: '#f4f1ea',
        opacity: (0.08 + rand() * 0.26).toFixed(2),
      })
    );
  }

  cx = w * 0.55;
  cy = h * 0.42;
  const r0 = Math.min(w, h) * 0.45;
  let d = '';
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const r = r0 * (1 - t * 0.9);
    const ang = Math.PI * 0.78 + t * TURNS * Math.PI * 2;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * 0.92;
    d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }

  route = make('path', { d, fill: 'none', stroke: 'rgba(244, 241, 234, 0.14)', 'stroke-width': 2, 'stroke-dasharray': '5 7' });
  svg.append(route);
  routeLen = route.getTotalLength();

  glowPath = make('path', { d, fill: 'none', stroke: 'rgba(255, 140, 64, 0.28)', 'stroke-width': 7, 'stroke-linecap': 'round' });
  burnPath = make('path', { d, fill: 'none', stroke: '#ff7a3d', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
  svg.append(glowPath, burnPath);
  for (const path of [glowPath, burnPath]) {
    path.style.strokeDasharray = routeLen + ' ' + routeLen;
    path.style.strokeDashoffset = String(routeLen);
  }

  sparks = [];
  for (let i = 0; i < 6; i++) {
    const spark = make('circle', { r: 1.4, fill: '#ffd9a8', opacity: 0 });
    sparks.push(spark);
    svg.append(spark);
  }

  tip = make('g', {});
  tip.append(make('circle', { r: 14, fill: 'rgba(255, 122, 48, 0.16)' }));
  tip.append(make('circle', { r: 7, fill: 'rgba(255, 150, 70, 0.4)' }));
  tip.append(make('circle', { r: 2.6, fill: '#fff2df' }));
  svg.append(tip);

  ring2 = make('circle', { cx, cy, r: 24, fill: 'none', stroke: 'rgba(255, 180, 94, 0.35)', 'stroke-width': 1.5, opacity: 0 });
  ring1 = make('circle', { cx, cy, r: 30, fill: 'none', stroke: 'rgba(255, 180, 94, 0.5)', 'stroke-width': 1.5, opacity: 0 });
  svg.append(ring2, ring1);

  rays = [];
  tips = [];
  for (let i = 0; i < RAYS; i++) {
    const ray = make('line', { stroke: RAY_COLORS[i % RAY_COLORS.length], 'stroke-width': 2.5, 'stroke-linecap': 'round', opacity: 0 });
    const dot = make('circle', { r: 3, fill: RAY_COLORS[i % RAY_COLORS.length], opacity: 0 });
    rays.push(ray);
    tips.push(dot);
    svg.append(ray, dot);
  }

  badge = make('g', {});
  badgeRing = make('circle', { cx, cy, r: 26, fill: '#141826', stroke: 'rgba(244, 241, 234, 0.28)', 'stroke-width': 1.5 });
  const innerRing = make('circle', { cx, cy, r: 17, fill: 'none', stroke: 'rgba(244, 241, 234, 0.15)', 'stroke-width': 1 });
  star = make('path', { d: starPath(cx, cy, 10), fill: 'rgba(255, 180, 94, 0.3)' });
  badge.append(badgeRing, innerRing, star);
  svg.append(badge);
}

function render(p) {
  const burn = clamp01(p / BURN_END);
  const offset = routeLen * (1 - burn);
  burnPath.style.strokeDashoffset = offset.toFixed(1);
  glowPath.style.strokeDashoffset = offset.toFixed(1);
  const pt = route.getPointAtLength(routeLen * burn);
  gsap.set(tip, { x: pt.x, y: pt.y });

  const lit = burn > 0.005 && burn < 0.995;
  sparks.forEach((spark, i) => {
    const ang = i * 1.13 + p * 22;
    const dist = 7 + ((i * 0.63 + burn * 4.1) % 1) * 15;
    spark.setAttribute('cx', (pt.x + Math.cos(ang) * dist).toFixed(1));
    spark.setAttribute('cy', (pt.y + Math.sin(ang) * dist).toFixed(1));
    spark.setAttribute('opacity', lit ? '0.85' : '0');
  });

  const a = easeOutCubic(clamp01((p - BURN_END) / BURST_SPAN));
  rays.forEach((ray, i) => {
    const ang = (i / rays.length) * Math.PI * 2 + 0.3;
    const r1 = 30 + a * 6;
    const r2 = 30 + a * (108 + (i % 3) * 36);
    ray.setAttribute('x1', (cx + Math.cos(ang) * r1).toFixed(1));
    ray.setAttribute('y1', (cy + Math.sin(ang) * r1).toFixed(1));
    ray.setAttribute('x2', (cx + Math.cos(ang) * r2).toFixed(1));
    ray.setAttribute('y2', (cy + Math.sin(ang) * r2).toFixed(1));
    ray.setAttribute('opacity', a.toFixed(2));
  });
  tips.forEach((dot, i) => {
    const ang = (i / tips.length) * Math.PI * 2 + 0.3;
    const r2 = 38 + a * (108 + (i % 3) * 36);
    dot.setAttribute('cx', (cx + Math.cos(ang) * r2).toFixed(1));
    dot.setAttribute('cy', (cy + Math.sin(ang) * r2).toFixed(1));
    dot.setAttribute('r', (2 + a * 2).toFixed(2));
    dot.setAttribute('opacity', a.toFixed(2));
  });
  ring1.setAttribute('r', (30 + a * 150).toFixed(1));
  ring1.setAttribute('opacity', (0.5 * (1 - a)).toFixed(2));
  ring2.setAttribute('r', (24 + a * 92).toFixed(1));
  ring2.setAttribute('opacity', (0.35 * (1 - a)).toFixed(2));

  gsap.set(badge, { scale: 1 + 0.18 * a, svgOrigin: cx + ' ' + cy });
  badgeRing.setAttribute('stroke', a > 0 ? '#ffb45e' : 'rgba(244, 241, 234, 0.28)');
  star.setAttribute('fill', 'rgba(255, 180, 94, ' + (0.3 + 0.7 * Math.max(a, burn * 0.5)).toFixed(2) + ')');

  readout.textContent = a > 0
    ? p >= 1 ? 'LIT · FINALE' : 'IGNITION'
    : 'FUSE ' + String(Math.round(p * 100)).padStart(3, '0') + '%';
}

build();
render(0);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => render(self.progress),
});

let timer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    build();
    render(0);
  }, 180);
});
