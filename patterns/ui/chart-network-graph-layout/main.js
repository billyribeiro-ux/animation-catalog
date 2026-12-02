/**
 * A force-directed network graph settling.
 *
 * Thirty-two microservice nodes start coiled in a tense central tangle and relax into a
 * four-cluster topology via Coulomb repulsion, Hooke's law springs, collision separation
 * and exponential alpha cooling. Physics integrates in fixed wall-clock sub-steps so the
 * settling pace stays accurate at any frame rate, with curved velocity trails and dragging.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REPULSION = 2400; // Coulomb repulsion strength separating every node pair
const SPRING_K = 0.022; // Hooke spring stiffness pulling connected services together
const CLUSTER_PULL = 0.0065; // gentle domain gravity organizing the four cluster zones
const DAMPING = 0.87; // per-substep velocity damping factor
const ALPHA_DECAY = 0.991; // cooling multiplier per 1/60s substep until equilibrium
const TRAIL_POINTS = 14; // history samples drawn behind each settling node
const HOLD_SECONDS = 5.5; // seconds settled graph rests before gently re-seeding
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 1140;
const H = 510;
const CX = W * 0.5;
const CY = H * 0.5;
const SUBSTEP = 1 / 60;

const CLUSTERS = [
  { id: 0, name: 'Edge Gateway', code: 'GW', color: '#3b4cca', tint: 'rgba(59, 76, 202, 0.05)', ax: W * 0.24, ay: H * 0.30 },
  { id: 1, name: 'Identity & Auth', code: 'ID', color: '#d94832', tint: 'rgba(217, 72, 50, 0.05)', ax: W * 0.75, ay: H * 0.29 },
  { id: 2, name: 'Billing Ledger', code: 'BL', color: '#13855f', tint: 'rgba(19, 133, 95, 0.05)', ax: W * 0.27, ay: H * 0.72 },
  { id: 3, name: 'Search & ML', code: 'ML', color: '#c97d10', tint: 'rgba(201, 125, 16, 0.05)', ax: W * 0.74, ay: H * 0.72 },
];

const RAW_NODES = [
  // Gateway (0..7)
  { id: 'edge-gw', label: 'edge-gateway', cluster: 0, hub: true },
  { id: 'router', label: 'http-router', cluster: 0 },
  { id: 'ratelimit', label: 'rate-limiter', cluster: 0 },
  { id: 'tls-term', label: 'tls-proxy', cluster: 0 },
  { id: 'cdn-sync', label: 'cdn-sync', cluster: 0 },
  { id: 'ws-hub', label: 'ws-broker', cluster: 0 },
  { id: 'waf-core', label: 'waf-guard', cluster: 0 },
  { id: 'telemetry', label: 'otel-ingest', cluster: 0 },
  // Identity & Auth (8..15)
  { id: 'auth-core', label: 'auth-core', cluster: 1, hub: true },
  { id: 'oauth', label: 'oauth-idp', cluster: 1 },
  { id: 'sessions', label: 'session-kv', cluster: 1 },
  { id: 'rbac', label: 'policy-rbac', cluster: 1 },
  { id: 'kms', label: 'key-vault', cluster: 1 },
  { id: 'mfa', label: 'mfa-verify', cluster: 1 },
  { id: 'audit', label: 'audit-log', cluster: 1 },
  { id: 'orgs', label: 'tenant-dir', cluster: 1 },
  // Billing Ledger (16..23)
  { id: 'ledger', label: 'ledger-core', cluster: 2, hub: true },
  { id: 'invoices', label: 'invoice-gen', cluster: 2 },
  { id: 'metering', label: 'usage-meter', cluster: 2 },
  { id: 'payouts', label: 'payout-rail', cluster: 2 },
  { id: 'tax-calc', label: 'tax-engine', cluster: 2 },
  { id: 'webhooks', label: 'hook-relay', cluster: 2 },
  { id: 'credits', label: 'credit-pool', cluster: 2 },
  { id: 'recon', label: 'reconciler', cluster: 2 },
  // Search & ML (24..31)
  { id: 'search-api', label: 'search-api', cluster: 3, hub: true },
  { id: 'indexer', label: 'doc-indexer', cluster: 3 },
  { id: 'embedder', label: 'embed-gpu', cluster: 3 },
  { id: 'rerank', label: 'rerank-v2', cluster: 3 },
  { id: 'vectors', label: 'vector-db', cluster: 3 },
  { id: 'features', label: 'feature-kv', cluster: 3 },
  { id: 'suggest', label: 'typeahead', cluster: 3 },
  { id: 'eval-pipe', label: 'eval-runner', cluster: 3 },
];

const RAW_EDGES = [
  // Cluster 0 internal
  ['edge-gw', 'router'], ['edge-gw', 'ratelimit'], ['edge-gw', 'tls-term'],
  ['edge-gw', 'ws-hub'], ['edge-gw', 'waf-core'], ['router', 'cdn-sync'],
  ['router', 'telemetry'], ['waf-core', 'ratelimit'], ['ws-hub', 'telemetry'],
  // Cluster 1 internal
  ['auth-core', 'oauth'], ['auth-core', 'sessions'], ['auth-core', 'rbac'],
  ['auth-core', 'kms'], ['auth-core', 'mfa'], ['auth-core', 'orgs'],
  ['rbac', 'audit'], ['oauth', 'sessions'], ['kms', 'audit'],
  // Cluster 2 internal
  ['ledger', 'invoices'], ['ledger', 'metering'], ['ledger', 'payouts'],
  ['ledger', 'tax-calc'], ['ledger', 'credits'], ['ledger', 'recon'],
  ['invoices', 'webhooks'], ['metering', 'credits'], ['payouts', 'recon'],
  // Cluster 3 internal
  ['search-api', 'indexer'], ['search-api', 'embedder'], ['search-api', 'rerank'],
  ['search-api', 'vectors'], ['search-api', 'suggest'], ['indexer', 'vectors'],
  ['embedder', 'vectors'], ['rerank', 'features'], ['embedder', 'eval-pipe'],
  // Cross-cluster bridges
  ['edge-gw', 'auth-core'], ['edge-gw', 'search-api'], ['edge-gw', 'ledger'],
  ['router', 'rbac'], ['auth-core', 'ledger'], ['auth-core', 'orgs'],
  ['telemetry', 'metering'], ['metering', 'search-api'], ['webhooks', 'ws-hub'],
  ['audit', 'recon'], ['features', 'sessions'],
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const svg = document.querySelector('[data-svg]');
const alphaEl = document.querySelector('[data-alpha]');
const energyFill = document.querySelector('[data-energy-fill]');
const stateEl = document.querySelector('[data-state]');
const reseedBtn = document.querySelector('[data-reseed]');

const zonesG = svgEl('g');
const trailsG = svgEl('g');
const edgesG = svgEl('g');
const nodesG = svgEl('g');
svg.append(zonesG, trailsG, edgesG, nodesG);

// Subtle architectural sector halos around each target domain zone.
CLUSTERS.forEach((c) => {
  zonesG.appendChild(
    svgEl('circle', {
      cx: c.ax,
      cy: c.ay,
      r: 108,
      fill: c.tint,
      stroke: c.color,
      'stroke-opacity': 0.16,
      'stroke-dasharray': '4 5',
      'stroke-width': 1.2,
    }),
  );
  const cap = svgEl('text', {
    class: 'zone-caption',
    x: c.ax,
    y: c.ay - 90,
    'text-anchor': 'middle',
    fill: c.color,
    opacity: 0.65,
  });
  cap.textContent = c.name;
  zonesG.appendChild(cap);
});

const nodes = RAW_NODES.map((n, index) => {
  const cluster = CLUSTERS[n.cluster];
  const r = n.hub ? 17 : 9.5;
  const trailEl = svgEl('polyline', {
    fill: 'none',
    stroke: cluster.color,
    'stroke-width': n.hub ? 2.8 : 1.9,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    opacity: 0.48,
  });
  trailsG.appendChild(trailEl);

  const g = svgEl('g', { class: 'node-group' });
  const halo = svgEl('circle', {
    r: n.hub ? r + 7 : r + 3.5,
    fill: cluster.color,
    opacity: n.hub ? 0.16 : 0.1,
  });
  const circle = svgEl('circle', {
    r,
    fill: n.hub ? cluster.color : '#ffffff',
    stroke: cluster.color,
    'stroke-width': n.hub ? 3 : 2.6,
  });
  const text = svgEl('text', {
    class: n.hub ? 'hub-label' : 'node-label',
    x: r + 7,
    y: 4,
  });
  text.textContent = n.label;
  g.append(halo, circle, text);
  if (n.hub) {
    const code = svgEl('text', {
      class: 'hub-code',
      x: 0,
      y: 3.5,
      'text-anchor': 'middle',
    });
    code.textContent = cluster.code;
    g.appendChild(code);
  }
  nodesG.appendChild(g);

  return {
    ...n,
    index,
    clusterObj: cluster,
    r,
    x: CX,
    y: CY,
    vx: 0,
    vy: 0,
    trail: [],
    trailEl,
    g,
    circle,
  };
});

const nodeMap = new Map(nodes.map((n) => [n.id, n]));
const edges = RAW_EDGES.map(([aId, bId]) => {
  const a = nodeMap.get(aId);
  const b = nodeMap.get(bId);
  const cross = a.cluster !== b.cluster;
  const line = svgEl('line', {
    stroke: cross ? '#9aa9be' : a.clusterObj.color,
    'stroke-opacity': cross ? 0.52 : 0.36,
    'stroke-width': cross ? 1.5 : 1.9,
    'stroke-dasharray': cross ? '5 4' : 'none',
  });
  edgesG.appendChild(line);
  return { a, b, cross, rest: cross ? 230 : 84, line };
});

let seed = 913;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let alpha = 1;
let settledAt = null;
let dragNode = null;
let lastTime = 0;
let accumulator = 0;

function seedTangle() {
  alpha = 1;
  settledAt = null;
  nodes.forEach((n, i) => {
    const angle = (i / nodes.length) * Math.PI * 2 * 3 + rand() * 0.4;
    const radius = 16 + rand() * 48;
    n.x = CX + Math.cos(angle) * radius;
    n.y = CY + Math.sin(angle) * radius * 0.78;
    n.vx = (rand() - 0.5) * 1.4;
    n.vy = (rand() - 0.5) * 1.4;
    n.trail = [[n.x, n.y]];
  });
  lastTime = performance.now() / 1000;
  accumulator = 0;
  paint();
}

function stepPhysics() {
  // 1. Pairwise Coulomb repulsion + collision push.
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distSq = dx * dx + dy * dy;
      if (distSq < 1) {
        dx = 0.7;
        dy = -0.7;
        distSq = 1;
      }
      const dist = Math.sqrt(distSq);
      const repulse = (REPULSION / (distSq + 320)) * (0.25 + alpha * 0.85);
      const fx = (dx / dist) * repulse;
      const fy = (dy / dist) * repulse;
      a.vx -= fx;
      a.vy -= fy;
      b.vx += fx;
      b.vy += fy;

      const minDist = a.r + b.r + 38;
      if (dist < minDist) {
        const overlap = (minDist - dist) * 0.085;
        const ox = (dx / dist) * overlap;
        const oy = (dy / dist) * overlap;
        a.vx -= ox;
        a.vy -= oy;
        b.vx += ox;
        b.vy += oy;
      }
    }
  }

  // 2. Hooke's law springs along dependency edges.
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const dx = e.b.x - e.a.x;
    const dy = e.b.y - e.a.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const force = (dist - e.rest) * SPRING_K * (0.3 + alpha * 0.8);
    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;
    e.a.vx += fx;
    e.a.vy += fy;
    e.b.vx -= fx;
    e.b.vy -= fy;
  }

  // 3. Domain gravity, velocity integration and soft boundary containment.
  const padX = 82;
  const padY = 44;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n === dragNode) {
      n.vx = 0;
      n.vy = 0;
    } else {
      n.vx += (n.clusterObj.ax - n.x) * CLUSTER_PULL * (0.25 + alpha * 0.9);
      n.vy += (n.clusterObj.ay - n.y) * CLUSTER_PULL * (0.25 + alpha * 0.9);
      n.vx *= DAMPING;
      n.vy *= DAMPING;
      // Cap per-substep displacement so the initial burst stays smooth and readable.
      const spd = Math.hypot(n.vx, n.vy);
      if (spd > 5.2) {
        n.vx = (n.vx / spd) * 5.2;
        n.vy = (n.vy / spd) * 5.2;
      }
      n.x = Math.max(padX, Math.min(W - padX - 48, n.x + n.vx));
      n.y = Math.max(padY, Math.min(H - padY, n.y + n.vy));
    }
    n.trail.push([n.x, n.y]);
    if (n.trail.length > TRAIL_POINTS) n.trail.shift();
  }

  if (!dragNode) {
    alpha = Math.max(0.03, alpha * ALPHA_DECAY);
  }
}

function paint() {
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    e.line.setAttribute('x1', e.a.x.toFixed(1));
    e.line.setAttribute('y1', e.a.y.toFixed(1));
    e.line.setAttribute('x2', e.b.x.toFixed(1));
    e.line.setAttribute('y2', e.b.y.toFixed(1));
  }

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    n.g.setAttribute('transform', `translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})`);
    const pts = n.trail.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    n.trailEl.setAttribute('points', pts);
    const speed = Math.hypot(n.vx, n.vy);
    n.trailEl.setAttribute('opacity', String(Math.min(0.62, speed * 0.16)));
  }

  const pct = Math.round(alpha * 100);
  alphaEl.textContent = `${pct}%`;
  energyFill.style.transform = `scaleX(${Math.max(0.04, alpha).toFixed(3)})`;
  if (alpha > 0.62) {
    stateEl.textContent = 'Bursting · 32 services';
  } else if (alpha > 0.22) {
    stateEl.textContent = 'Relaxing springs · 4 clusters';
  } else {
    stateEl.textContent = 'Equilibrium · 32 services';
  }
}

function tick() {
  const now = performance.now() / 1000;
  if (lastTime === 0) {
    lastTime = now;
    return;
  }
  const elapsed = Math.min(0.18, Math.max(0, now - lastTime));
  lastTime = now;
  accumulator += elapsed;

  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 11) {
    stepPhysics();
    accumulator -= SUBSTEP;
    steps++;
  }

  if (alpha <= 0.05 && !dragNode) {
    if (settledAt === null) settledAt = now;
    if (now - settledAt > HOLD_SECONDS) {
      seedTangle();
      return;
    }
  } else {
    settledAt = null;
  }

  paint();
}

// Pointer drag interaction reheats the layout so neighbors spring along live.
function svgPoint(e) {
  const rect = svg.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

nodes.forEach((n) => {
  n.g.addEventListener('pointerdown', (e) => {
    dragNode = n;
    alpha = Math.max(alpha, 0.55);
    svg.setPointerCapture(e.pointerId);
  });
});

svg.addEventListener('pointermove', (e) => {
  if (!dragNode) return;
  const pt = svgPoint(e);
  dragNode.x = Math.max(60, Math.min(W - 80, pt.x));
  dragNode.y = Math.max(36, Math.min(H - 36, pt.y));
  alpha = Math.max(alpha, 0.45);
});

svg.addEventListener('pointerup', () => {
  dragNode = null;
});

reseedBtn.addEventListener('click', seedTangle);

seedTangle();
lastTime = 0;
for (let i = 0; i < 4; i++) stepPhysics();
paint();
requestAnimationFrame(() => {
  lastTime = performance.now() / 1000;
  gsap.ticker.add(tick);
});
