/**
 * Zooming into a treemap.
 *
 * A balanced binary squarified layout assigns every division and child cluster normalized
 * coordinates in [0..1]. Clicking a division animates the active viewport bounds [x0, y0,
 * x1, y1] with GSAP and re-projects every rectangle on each frame, keeping borders and text
 * razor-sharp while sibling divisions slide off-stage and nested services emerge in detail.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_DURATION = 1.9; // seconds for the viewport bounds to zoom into or out of a sector
const ZOOM_EASE = 'power2.inOut'; // symmetric curve that keeps mid-zoom framing readable
const TILE_GAP = 6; // px gutter between sibling rectangles
// ---------------------------------------------------------------------------------------------

const TREE = {
  name: 'All Divisions',
  children: [
    {
      id: 'ai',
      name: 'AI Inference',
      featured: true,
      bg: 'linear-gradient(145deg, #b5542d 0%, #86391c 100%)',
      childBg: ['#c45d34', '#ad4d28', '#994120', '#87381b', '#752f16'],
      children: [
        { name: 'H100 Training Cluster', value: 680, nodes: '512 GPUs', util: 94 },
        { name: 'Realtime Token API', value: 490, nodes: '320 GPUs', util: 88 },
        { name: 'Embedding Pipeline', value: 295, nodes: '148 nodes', util: 79 },
        { name: 'Vector Index Cache', value: 225, nodes: '96 nodes', util: 84 },
        { name: 'Model Registry', value: 150, nodes: '42 nodes', util: 66 },
      ],
    },
    {
      id: 'compute',
      name: 'Core Compute',
      bg: 'linear-gradient(145deg, #2f6c9a 0%, #1d496c 100%)',
      childBg: ['#3578ab', '#2c6694', '#245780', '#1d496c'],
      children: [
        { name: 'Kubernetes Fleet', value: 520, nodes: '1,420 pods', util: 81 },
        { name: 'Batch Workers', value: 290, nodes: '640 workers', util: 73 },
        { name: 'Edge Isolates', value: 220, nodes: '38 PoPs', util: 69 },
        { name: 'Build Runners', value: 150, nodes: '210 runners', util: 62 },
      ],
    },
    {
      id: 'storage',
      name: 'Distributed Storage',
      bg: 'linear-gradient(145deg, #278073 0%, #18584f 100%)',
      childBg: ['#2d8f81', '#25796d', '#1e665c', '#18544c'],
      children: [
        { name: 'Object Data Lake', value: 360, nodes: '18.4 PB', util: 76 },
        { name: 'NVMe Block Volumes', value: 230, nodes: '4.2 PB', util: 89 },
        { name: 'Timeseries Store', value: 140, nodes: '1.8 PB', util: 72 },
        { name: 'Cold Archive', value: 90, nodes: '24.0 PB', util: 54 },
      ],
    },
    {
      id: 'network',
      name: 'Global Networking',
      bg: 'linear-gradient(145deg, #6250a3 0%, #443678 100%)',
      childBg: ['#6d5ab3', '#5a4999', '#493a7f'],
      children: [
        { name: 'CDN Edge Egress', value: 260, nodes: '142 Tbps', util: 82 },
        { name: 'Private Backbone', value: 190, nodes: '18 regions', util: 71 },
        { name: 'Anycast DNS', value: 110, nodes: '44 PoPs', util: 58 },
      ],
    },
    {
      id: 'security',
      name: 'Security & Auth',
      bg: 'linear-gradient(145deg, #984162 0%, #6b2a44 100%)',
      childBg: ['#a6486c', '#8b3a59', '#732e49'],
      children: [
        { name: 'Zero-Trust Mesh', value: 185, nodes: '100% mTLS', util: 78 },
        { name: 'KMS & Secrets Vault', value: 140, nodes: '24 HSMs', util: 64 },
        { name: 'WAF & DDoS Shield', value: 95, nodes: '38 PoPs', util: 61 },
      ],
    },
  ],
};

// Sum values bottom-up.
TREE.children.forEach((sec) => {
  sec.value = sec.children.reduce((acc, c) => acc + c.value, 0);
});
TREE.value = TREE.children.reduce((acc, s) => acc + s.value, 0);

// Balanced binary treemap partition: splits items into two weight-matched halves along the
// longer axis of the bounding box to avoid thin slivers.
function layoutBinary(items, x0, y0, x1, y1) {
  if (items.length === 0) return;
  if (items.length === 1) {
    items[0].rect = { x0, y0, x1, y1 };
    return;
  }
  const total = items.reduce((s, it) => s + it.value, 0);
  let sum = 0;
  let split = 1;
  for (let i = 0; i < items.length - 1; i++) {
    sum += items[i].value;
    split = i + 1;
    if (sum >= total * 0.48) break;
  }
  const left = items.slice(0, split);
  const right = items.slice(split);
  const ratio = left.reduce((s, it) => s + it.value, 0) / total;

  if (x1 - x0 >= y1 - y0) {
    const midX = x0 + (x1 - x0) * ratio;
    layoutBinary(left, x0, y0, midX, y1);
    layoutBinary(right, midX, y0, x1, y1);
  } else {
    const midY = y0 + (y1 - y0) * ratio;
    layoutBinary(left, x0, y0, x1, midY);
    layoutBinary(right, x0, midY, x1, y1);
  }
}

layoutBinary(TREE.children, 0, 0, 1, 1);
TREE.children.forEach((sec) => {
  const { x0, y0, x1, y1 } = sec.rect;
  layoutBinary(sec.children, x0, y0, x1, y1);
});

const fmtMoney = (k) => (k >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${k}k`);

const stage = document.querySelector('[data-stage]');
const totalEl = document.querySelector('[data-total]');
const scopeEl = document.querySelector('[data-scope]');
const crumbsEl = document.querySelector('[data-crumbs]');
const zoomOutBtn = document.querySelector('[data-zoom-out]');

const sectorNodes = [];
const childNodes = [];

TREE.children.forEach((sec) => {
  sec.children.forEach((child, cIdx) => {
    const el = document.createElement('div');
    el.className = 'tile child-tile';
    el.style.background = sec.childBg[cIdx % sec.childBg.length];
    const pct = ((child.value / sec.value) * 100).toFixed(1);
    el.innerHTML = `
      <div class="child-header">
        <h3 class="child-name">${child.name}</h3>
        <span class="child-tag">${pct}%</span>
      </div>
      <div class="child-meta">
        <div class="child-val-row">
          <span class="child-val">${fmtMoney(child.value)}</span>
          <span class="child-nodes">${child.nodes} · ${child.util}% util</span>
        </div>
        <div class="util-track"><div class="util-fill" style="width:${child.util}%"></div></div>
      </div>
    `;
    el.addEventListener('click', () => {
      if (activeSector) zoomTo(null);
    });
    stage.appendChild(el);
    childNodes.push({ el, child, sector: sec, rect: child.rect });
  });

  const el = document.createElement('div');
  el.className = 'tile sector-tile';
  if (sec.featured) el.setAttribute('data-zoom-target', '');
  el.style.background = sec.bg;
  const share = ((sec.value / TREE.value) * 100).toFixed(1);
  el.innerHTML = `
    <div class="sector-top">
      <h2 class="sector-name">${sec.name}</h2>
      <span class="sector-pill">${sec.children.length} clusters ↗</span>
    </div>
    <div class="sector-bottom">
      <span class="sector-val">${fmtMoney(sec.value)}</span>
      <span class="sector-share">${share}% of spend</span>
    </div>
  `;
  el.addEventListener('click', () => zoomTo(sec));
  stage.appendChild(el);
  sectorNodes.push({ el, sector: sec, rect: sec.rect });
});

// Active viewport in normalized [0..1] coordinates plus reveal progress (0 = overview, 1 = zoomed).
const view = { x0: 0, y0: 0, x1: 1, y1: 1, reveal: 0 };
let activeSector = null;
let zoomTween = null;

function render() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  const spanX = Math.max(1e-4, view.x1 - view.x0);
  const spanY = Math.max(1e-4, view.y1 - view.y0);

  const project = (r) => {
    const px = ((r.x0 - view.x0) / spanX) * w;
    const py = ((r.y0 - view.y0) / spanY) * h;
    const pw = ((r.x1 - r.x0) / spanX) * w;
    const ph = ((r.y1 - r.y0) / spanY) * h;
    return {
      x: px + TILE_GAP / 2,
      y: py + TILE_GAP / 2,
      w: Math.max(0, pw - TILE_GAP),
      h: Math.max(0, ph - TILE_GAP),
    };
  };

  const sectorFade = Math.max(0, 1 - view.reveal * 1.45);
  const childFade = Math.min(1, Math.max(0, (view.reveal - 0.12) * 1.25));

  sectorNodes.forEach(({ el, sector, rect }) => {
    const box = project(rect);
    el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    el.style.width = `${box.w.toFixed(1)}px`;
    el.style.height = `${box.h.toFixed(1)}px`;
    el.style.opacity = activeSector && sector === activeSector ? String(sectorFade) : String(Math.max(0.25, 1 - view.reveal * 0.75));
  });

  childNodes.forEach(({ el, sector, rect }) => {
    const box = project(rect);
    el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    el.style.width = `${box.w.toFixed(1)}px`;
    el.style.height = `${box.h.toFixed(1)}px`;
    const isTarget = activeSector && sector === activeSector;
    el.style.opacity = isTarget ? String(childFade) : '0';
  });
}

function updateChrome(sector) {
  crumbsEl.innerHTML = '';
  const rootBtn = document.createElement('button');
  rootBtn.className = `crumb-btn${sector ? '' : ' is-current'}`;
  rootBtn.type = 'button';
  rootBtn.textContent = 'All Divisions';
  rootBtn.addEventListener('click', () => zoomTo(null));
  crumbsEl.appendChild(rootBtn);

  if (sector) {
    const sep = document.createElement('span');
    sep.className = 'crumb-sep';
    sep.textContent = '/';
    const cur = document.createElement('button');
    cur.className = 'crumb-btn is-current';
    cur.type = 'button';
    cur.textContent = sector.name;
    crumbsEl.append(sep, cur);

    const share = ((sector.value / TREE.value) * 100).toFixed(1);
    totalEl.textContent = fmtMoney(sector.value);
    scopeEl.textContent = `${share}% of total spend · ${sector.children.length} clusters`;
    zoomOutBtn.classList.remove('is-hidden');
    stage.classList.add('is-zoomed');
  } else {
    totalEl.textContent = fmtMoney(TREE.value);
    scopeEl.textContent = '5 divisions · 19 active clusters';
    zoomOutBtn.classList.add('is-hidden');
    stage.classList.remove('is-zoomed');
  }
}

function zoomTo(sector) {
  if (zoomTween) zoomTween.kill();
  const target = sector ? sector.rect : { x0: 0, y0: 0, x1: 1, y1: 1 };
  if (sector) activeSector = sector;
  updateChrome(sector);

  zoomTween = gsap.to(view, {
    x0: target.x0,
    y0: target.y0,
    x1: target.x1,
    y1: target.y1,
    reveal: sector ? 1 : 0,
    duration: ZOOM_DURATION,
    ease: ZOOM_EASE,
    onUpdate: render,
    onComplete() {
      if (!sector) {
        activeSector = null;
        render();
      }
    },
  });
}

zoomOutBtn.addEventListener('click', () => zoomTo(null));
new ResizeObserver(render).observe(stage);
updateChrome(null);
render();
