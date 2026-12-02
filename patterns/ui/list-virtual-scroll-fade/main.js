/**
 * Virtual scroll fade list: a fixed recycled pool of DOM rows renders a 180-record audit log
 * driven by window scroll via ScrollTrigger. Rows entering or exiting the viewport fade zone
 * smoothly interpolate opacity, vertical drift and scale so arrivals feel weightless.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_ROWS = 180; // logical records backed by the recycled DOM pool
const ROW_HEIGHT = 60; // fixed row height in px for O(1) virtual indexing
const POOL_SIZE = 12; // mounted DOM nodes recycled across the entire dataset
const FADE_BAND = 172; // px zone at the viewport edges where rows fade into range
const ENTER_SHIFT = 18; // px vertical offset applied as a row fades in at the edge
const MIN_OPACITY = 0.04; // lowest opacity at the outer rim of the fade band
const SCRUB = 0.4; // seconds the virtual scroll lags behind native scroll
// ---------------------------------------------------------------------------------------------

const SERVICES = [
  'auth-gateway',
  'edge-router',
  'billing-ledger',
  'search-index',
  'media-worker',
  'webhook-relay',
  'session-store',
  'vector-cache',
];
const EVENTS = [
  'Rotated regional signing key and flushed token cache',
  'Compacted WAL segments across primary read replicas',
  'Promoted canary build to 100% regional traffic weight',
  'Rebuilt shard histogram after batch ingestion spike',
  'Verified TLS certificate chain renewal on edge PoP',
  'Drained idle worker queue with zero dropped payloads',
  'Synced configuration snapshot to standby availability zone',
  'Completed scheduled schema checksum verification pass',
];
const REGIONS = ['us-east-1', 'eu-west-2', 'ap-south-1', 'us-west-2', 'eu-central-1', 'ap-east-1'];
const STATUSES = [
  { cls: 'ok', label: 'Healthy' },
  { cls: 'ok', label: 'Verified' },
  { cls: 'info', label: 'Synced' },
  { cls: 'warn', label: 'Retried' },
];

const records = Array.from({ length: TOTAL_ROWS }, (_, index) => {
  const status = STATUSES[(index * 7 + 3) % STATUSES.length];
  const ms = 11 + ((index * 37) % 86);
  return {
    id: `#${String(index + 1).padStart(3, '0')}`,
    service: SERVICES[index % SERVICES.length],
    event: EVENTS[(index * 3 + 1) % EVENTS.length],
    region: REGIONS[(index * 5) % REGIONS.length],
    latency: `${ms} ms`,
    status,
  };
});

const viewport = document.querySelector('[data-viewport]');
const rangeEl = document.querySelector('[data-range]');
const poolEl = document.querySelector('[data-pool]');
const pctEl = document.querySelector('[data-pct]');
const thumb = document.querySelector('[data-thumb]');

poolEl.textContent = `${POOL_SIZE} / ${TOTAL_ROWS}`;

// Mount only the small recycled DOM pool once.
const pool = Array.from({ length: POOL_SIZE }, () => {
  const el = document.createElement('div');
  el.className = 'vrow';
  el.innerHTML =
    '<span class="cell-id"></span>' +
    '<span class="cell-svc"></span>' +
    '<span class="cell-msg"></span>' +
    '<span class="cell-region"></span>' +
    '<span class="cell-ms"></span>' +
    '<span class="cell-status"></span>';
  viewport.appendChild(el);
  return {
    el,
    bound: -1,
    id: el.children[0],
    svc: el.children[1],
    msg: el.children[2],
    region: el.children[3],
    ms: el.children[4],
    status: el.children[5],
  };
});

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smoothstep = (t) => t * t * (3 - 2 * t);

function bindSlot(slot, index) {
  if (slot.bound === index) return;
  slot.bound = index;
  const rec = records[index];
  slot.id.textContent = rec.id;
  slot.svc.textContent = rec.service;
  slot.msg.textContent = rec.event;
  slot.region.textContent = rec.region;
  slot.ms.textContent = rec.latency;
  slot.status.textContent = rec.status.label;
  slot.status.className = `cell-status ${rec.status.cls}`;
}

const scrollState = { progress: 0 };

function renderVirtual(progress) {
  const viewH = viewport.clientHeight || 468;
  const maxScroll = Math.max(0, TOTAL_ROWS * ROW_HEIGHT - viewH);
  const scrollTop = progress * maxScroll;
  const startIndex = Math.floor(scrollTop / ROW_HEIGHT);
  const visibleCount = Math.ceil(viewH / ROW_HEIGHT);
  const firstShown = Math.min(TOTAL_ROWS, startIndex + 1);
  const lastShown = Math.min(TOTAL_ROWS, startIndex + visibleCount);

  rangeEl.textContent = `#${String(firstShown).padStart(3, '0')}–#${String(lastShown).padStart(3, '0')}`;
  pctEl.textContent = `${Math.round(progress * 100)}%`;

  const trackH = viewport.parentElement.clientHeight - 24 - thumb.offsetHeight;
  thumb.style.transform = `translate3d(0, ${progress * Math.max(0, trackH)}px, 0)`;

  // Keep the first rows crisp at top stop (0%) and final rows crisp at bottom stop (100%).
  const topFadeWeight = clamp01(scrollTop / (ROW_HEIGHT * 1.2));
  const bottomFadeWeight = clamp01((maxScroll - scrollTop) / (ROW_HEIGHT * 1.2));

  for (let i = 0; i < POOL_SIZE; i++) {
    const slot = pool[i];
    const index = startIndex - 1 + i;
    if (index < 0 || index >= TOTAL_ROWS) {
      slot.el.style.opacity = '0';
      slot.el.style.transform = 'translate3d(0, -120px, 0)';
      continue;
    }

    bindSlot(slot, index);
    const y = index * ROW_HEIGHT - scrollTop;
    const distFromTop = y + ROW_HEIGHT * 0.5;
    const distFromBottom = viewH - (y + ROW_HEIGHT * 0.5);

    const topFactor = 1 - topFadeWeight * (1 - clamp01(distFromTop / FADE_BAND));
    const bottomFactor = 1 - bottomFadeWeight * (1 - clamp01(distFromBottom / FADE_BAND));
    const visibility = smoothstep(Math.min(topFactor, bottomFactor));

    const opacity = MIN_OPACITY + (1 - MIN_OPACITY) * visibility;
    const scale = 0.965 + 0.035 * visibility;
    const driftDir = distFromBottom < distFromTop ? 1 : -0.65;
    const shiftY = (1 - visibility) * ENTER_SHIFT * driftDir;

    slot.el.style.opacity = opacity.toFixed(3);
    slot.el.style.transform = `translate3d(0, ${(y + shiftY).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  }
}

renderVirtual(0);

gsap.to(scrollState, {
  progress: 1,
  ease: 'none',
  onUpdate: () => renderVirtual(scrollState.progress),
  scrollTrigger: {
    trigger: '[data-scroll-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => renderVirtual(scrollState.progress));
