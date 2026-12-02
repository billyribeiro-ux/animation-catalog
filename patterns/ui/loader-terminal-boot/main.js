/**
 * Terminal boot sequence loader.
 *
 * Streams timestamped kernel initialization lines into a console window while a footer
 * progress bar advances in sync. Starts warm so the first frame already shows active boot
 * output, then loops cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINE_INTERVAL = 0.24; // seconds between boot log lines
const HOLD_DURATION = 1.0; // seconds to hold the completed boot screen before restarting
const WARM_LINES = 2; // lines already printed at t = 0
const BOOT_LINES = [
  { ts: '0.014', tag: 'OK', kind: 'ok', text: 'ACPI: Core revision 20260410 initialized' },
  { ts: '0.068', tag: 'OK', kind: 'ok', text: 'CPU0: 16-core ARM64 cluster online at 3.80GHz' },
  { ts: '0.142', tag: 'OK', kind: 'ok', text: 'MEM: 64.0 GiB ECC memory map verified' },
  { ts: '0.235', tag: 'INFO', kind: 'info', text: 'NVMe0: Mounting /dev/nvme0n1p2 (ext4, journaled)' },
  { ts: '0.389', tag: 'OK', kind: 'ok', text: 'CRYPTO: Hardware entropy pool seeded (256-bit)' },
  { ts: '0.512', tag: 'OK', kind: 'ok', text: 'NET: eth0 link up 10GbE full-duplex · 10.24.0.14' },
  { ts: '0.674', tag: 'INFO', kind: 'info', text: 'MESH: Handshake with edge-coordinator-eu-west' },
  { ts: '0.820', tag: 'OK', kind: 'ok', text: 'GPU: Vulkan 1.4 compute queue ready' },
  { ts: '0.944', tag: 'OK', kind: 'ok', text: 'RUNTIME: Worker pool spawned (16 threads)' },
  { ts: '1.080', tag: 'OK', kind: 'ok', text: 'SYSTEM: Aegis node ready · accepting requests' },
];
// ---------------------------------------------------------------------------------------------

const logEl = document.querySelector('[data-log]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const phaseEl = document.querySelector('[data-phase]');

const cursor = document.createElement('span');
cursor.className = 'cursor';

const rowEls = BOOT_LINES.map((entry) => {
  const row = document.createElement('div');
  row.className = 'log-line';
  row.innerHTML = `<span class="ts">[ ${entry.ts} ]</span><span class="badge ${entry.kind}">[ ${entry.tag.padEnd(4, ' ')} ]</span><span class="msg">${entry.text}</span>`;
  logEl.appendChild(row);
  return row;
});

function showCount(count) {
  const clamped = Math.max(WARM_LINES, Math.min(BOOT_LINES.length, count));
  rowEls.forEach((row, index) => {
    row.style.opacity = index < clamped ? '1' : '0';
  });
  const activeMsg = rowEls[clamped - 1].querySelector('.msg');
  activeMsg.appendChild(cursor);

  const ratio = clamped / BOOT_LINES.length;
  gsap.set(fillEl, { scaleX: ratio });
  pctEl.textContent = `${Math.round(ratio * 100)}%`;
  phaseEl.textContent = clamped >= BOOT_LINES.length ? 'System ready' : `Loading module ${clamped}/${BOOT_LINES.length}`;
}

const state = { step: WARM_LINES };
const totalDuration = (BOOT_LINES.length - WARM_LINES) * LINE_INTERVAL;

const tl = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });
tl.fromTo(
  state,
  { step: WARM_LINES },
  {
    step: BOOT_LINES.length,
    duration: totalDuration,
    ease: 'none',
    onUpdate() {
      showCount(Math.floor(state.step));
    },
  }
);

showCount(WARM_LINES);
