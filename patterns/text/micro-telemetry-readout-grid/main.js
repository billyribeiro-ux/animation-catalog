/**
 * Micro telemetry readout grid: a dark monospace instrumentation header ticks live orbital
 * coordinates, SMPTE frame counters, signal bars, and status codes directly from a wall clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_FRAME = 4812; // starting frame counter index at t = 0
const FRAME_RATE = 60; // nominal telemetry frames per second
const BAR_COUNT = 16; // number of signal-strength bars in the carrier link cell
const STATUS_CYCLE = [
  { code: 'NOMINAL // 0x2A04', mode: 'RELAY ACTIVE', cls: 'badge-ok' },
  { code: 'SYNCING // 0x4F19', mode: 'PHASE ALIGN', cls: 'badge-info' },
  { code: 'VERIFY  // 0x8C30', mode: 'FEC CHECKSUM', cls: 'badge-warn' },
  { code: 'LOCKED  // 0x9E7B', mode: 'DOWNLINK OK', cls: 'badge-ok' },
];
const STATUS_INTERVAL_SEC = 1.05; // seconds between telemetry status code transitions
// ---------------------------------------------------------------------------------------------

const el = {
  dot: document.querySelector('[data-dot]'),
  utc: document.querySelector('[data-utc]'),
  coord: document.querySelector('[data-coord]'),
  alt: document.querySelector('[data-alt]'),
  frame: document.querySelector('[data-frame]'),
  delta: document.querySelector('[data-delta]'),
  status: document.querySelector('[data-status]'),
  mode: document.querySelector('[data-mode]'),
  crc: document.querySelector('[data-crc]'),
  snr: document.querySelector('[data-snr]'),
  barsWrap: document.querySelector('[data-bars]'),
  azel: document.querySelector('[data-azel]'),
  vel: document.querySelector('[data-vel]'),
  mach: document.querySelector('[data-mach]'),
  temp: document.querySelector('[data-temp]'),
  packet: document.querySelector('[data-packet]'),
  rate: document.querySelector('[data-rate]'),
  phase: document.querySelector('[data-phase]'),
  scanline: document.querySelector('[data-scanline]'),
  ring: document.querySelector('[data-ring]'),
  beacon: document.querySelector('[data-beacon]'),
};

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('span');
  bar.className = 'bar';
  el.barsWrap.appendChild(bar);
  bars.push(bar);
}

const two = (n) => String(Math.floor(n)).padStart(2, '0');
const hex4 = (n) => (Math.floor(Math.abs(n)) % 65536).toString(16).toUpperCase().padStart(4, '0');
const startAt = performance.now();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function render(nowSec) {
  const frameNum = BASE_FRAME + Math.floor(nowSec * FRAME_RATE);
  const totalSec = Math.floor(frameNum / FRAME_RATE);
  const ff = frameNum % FRAME_RATE;
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600) % 24;

  const lat = 37.8199 + Math.sin(nowSec * 0.42) * 1.482 + nowSec * 0.084;
  const lon = 122.4783 + Math.cos(nowSec * 0.36) * 2.135 - nowSec * 0.112;
  const alt = 412.84 + Math.sin(nowSec * 0.9) * 1.92;
  const az = (142.4 + nowSec * 14.5) % 360;
  const elev = 38.2 + Math.sin(nowSec * 0.85) * 12.6;
  const vel = 7.661 + Math.sin(nowSec * 1.3) * 0.018;
  const drift = Math.cos(nowSec * 1.7) * 0.024;
  const temp = 284.12 + Math.sin(nowSec * 0.7) * 0.86;
  const snr = 28.4 + Math.sin(nowSec * 1.8) * 2.1;
  const latency = 11.2 + Math.cos(nowSec * 2.3) * 1.4;
  const mbps = 418.4 + Math.sin(nowSec * 1.9) * 14.2;

  const msPart = String(Math.floor((nowSec * 1000) % 1000)).padStart(3, '0');
  const utcSec = (8 + Math.floor(nowSec)) % 60;
  const utcMin = 22 + Math.floor((8 + Math.floor(nowSec)) / 60);
  el.utc.textContent = `UTC 2026-12-02 14:${two(utcMin)}:${two(utcSec)}.${msPart}`;
  el.coord.textContent = `${lat.toFixed(4)}°N ${lon.toFixed(4)}°W`;
  el.alt.textContent = `ALT ${alt.toFixed(2)} KM`;

  const formattedFrame = String(frameNum).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1,$2');
  el.frame.textContent = `FRM ${formattedFrame} · ${two(hh)}:${two(mm)}:${two(ss)}:${two(ff)}`;
  el.delta.textContent = `ΔT ${(16.67 + Math.sin(nowSec * 4) * 0.14).toFixed(2)} MS`;

  const st = STATUS_CYCLE[Math.floor(nowSec / STATUS_INTERVAL_SEC) % STATUS_CYCLE.length];
  el.status.textContent = st.code;
  el.status.className = `cell-val ${st.cls}`;
  el.mode.textContent = st.mode;
  el.crc.textContent = `CRC ${hex4(frameNum * 37 + 40782)}`;

  el.snr.textContent = `SNR +${snr.toFixed(1)} dB · ${latency.toFixed(1)} MS`;
  el.azel.textContent = `AZ ${az.toFixed(1).padStart(5, '0')}° · EL +${elev.toFixed(1)}°`;
  el.vel.textContent = `${vel.toFixed(3)} KM/S · ${drift >= 0 ? '+' : '-'}${Math.abs(drift).toFixed(3)}`;
  el.mach.textContent = `MACH ${(vel * 2.916).toFixed(2)}`;
  el.temp.textContent = `${temp.toFixed(2)} K · ${(0.94 + Math.sin(nowSec) * 0.02).toFixed(2)} BAR`;
  el.packet.textContent = `PKT ${hex4(frameNum * 13 + 33953)}-${hex4(frameNum * 29 + 39938)}-${hex4(frameNum * 7 + 65304)}`;
  el.rate.textContent = `${mbps.toFixed(1)} MB/S`;

  el.dot.style.opacity = (0.45 + 0.55 * Math.abs(Math.sin(nowSec * 3.2))).toFixed(2);

  for (let i = 0; i < BAR_COUNT; i++) {
    const wave = 0.25 + 0.75 * Math.abs(Math.sin(nowSec * 3.1 - i * 0.42));
    bars[i].style.transform = `scaleY(${wave.toFixed(3)})`;
    bars[i].style.backgroundColor = wave > 0.78 ? '#34d399' : '#38bdf8';
  }

  // Sweep the companion orbital track reticle in sync with the header telemetry.
  const u = (nowSec * 0.24) % 1;
  const x = 10 + u * 400;
  const y = 85 - Math.sin(u * Math.PI * 2) * 44;
  el.scanline.setAttribute('x1', x.toFixed(1));
  el.scanline.setAttribute('x2', x.toFixed(1));
  el.beacon.setAttribute('cx', x.toFixed(1));
  el.beacon.setAttribute('cy', y.toFixed(1));
  el.ring.setAttribute('cx', x.toFixed(1));
  el.ring.setAttribute('cy', y.toFixed(1));
  el.phase.textContent = `PHASE ${(u * 360).toFixed(1).padStart(5, '0')}°`;
}

if (reduced) {
  render(0);
} else {
  render(0);
  gsap.ticker.add(() => {
    render((performance.now() - startAt) / 1000);
  });
}
