import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const PLATES = [
  {
    id: '01',
    day: 'DAY 01',
    date: '12 MAR 2026',
    kvp: '72 kVp · 4.0 mAs',
    stage: 'Acute fracture',
    note: 'Oblique mid-shaft tibial gap measures 3.8 mm. Locking compression plate and six cortical screws align both walls.',
    gapOpacity: 1,
    callusOpacity: 0,
    remodelOpacity: 0,
    hardwareOpacity: 1,
    ghostHolesOpacity: 0,
    pencilCallout: 'OPEN GAP · 3.8 MM',
    pencilSub: 'clean dark cleft',
    pencilType: 'gap',
  },
  {
    id: '02',
    day: 'WEEK 05',
    date: '16 APR 2026',
    kvp: '72 kVp · 3.8 mAs',
    stage: 'Soft callus',
    note: 'Cloudy periosteal callus pillows across the cleft. Margins soften as woven bone begins bridging under rigid fixation.',
    gapOpacity: 0.42,
    callusOpacity: 1,
    remodelOpacity: 0.15,
    hardwareOpacity: 1,
    ghostHolesOpacity: 0,
    pencilCallout: 'CALLUS BRIDGE',
    pencilSub: 'mineral cloud forms',
    pencilType: 'callus',
  },
  {
    id: '03',
    day: 'WEEK 14',
    date: '18 JUN 2026',
    kvp: '70 kVp · 3.8 mAs',
    stage: 'Consolidation',
    note: 'Dense lamellar bone replaces the cloud. Cortical wall runs continuous across the former fracture plane; hardware intact.',
    gapOpacity: 0.08,
    callusOpacity: 0.36,
    remodelOpacity: 0.92,
    hardwareOpacity: 1,
    ghostHolesOpacity: 0,
    pencilCallout: 'CORTEX SMOOTH',
    pencilSub: 'line closing flush',
    pencilType: 'remodel',
  },
  {
    id: '04',
    day: 'MONTH 06',
    date: '12 SEP 2026',
    kvp: '70 kVp · 3.6 mAs',
    stage: 'Hardware removed',
    note: 'Compression plate and six screws extracted. Faint ghost tracks remain as smooth cortical ivory restores full load.',
    gapOpacity: 0,
    callusOpacity: 0,
    remodelOpacity: 1,
    hardwareOpacity: 0,
    ghostHolesOpacity: 1,
    pencilCallout: 'PLATE GONE',
    pencilSub: 'ghost screw tracks',
    pencilType: 'healed',
  },
];

function makeGrainDataUrl() {
  const size = 220;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  let seed = 4219;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 95 + (seed % 145);
    d[i] = v;
    d[i + 1] = v + 2;
    d[i + 2] = v + 4;
    d[i + 3] = (seed % 5 === 0) ? 190 : 88;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function buildBoneSvg(p, index) {
  const uid = `pl${index}`;
  const hardwareBlock = p.hardwareOpacity > 0
    ? `
      <g opacity="${p.hardwareOpacity}">
        <!-- Titanium compression plate resting along anterior cortex -->
        <rect x="138" y="128" width="334" height="19" rx="5" fill="url(#metal-${uid})" stroke="#f8fafb" stroke-opacity="0.7" stroke-width="0.9"/>
        <rect x="143" y="131" width="324" height="5" rx="2.5" fill="#ffffff" fill-opacity="0.42"/>
        ${[166, 206, 246, 364, 404, 444].map((sx, i) => `
          <g>
            <!-- Screw shaft across both cortices -->
            <rect x="${sx - 4.2}" y="126" width="8.4" height="86" rx="1.8" fill="url(#screw-${uid})" opacity="0.92"/>
            <!-- Subtle thread ticks -->
            ${[149, 157, 165, 173, 181, 189, 197, 205].map((ty) =>
              `<line x1="${sx - 5.2}" y1="${ty}" x2="${sx + 5.2}" y2="${ty - 1.2}" stroke="#eef3f7" stroke-width="1.1" stroke-opacity="0.75"/>`
            ).join('')}
            <!-- Countersunk screw head -->
            <ellipse cx="${sx}" cy="137.5" rx="6.5" ry="5.5" fill="#f7fafc" stroke="#5b6670" stroke-width="1"/>
            <line x1="${sx - 2.8}" y1="137.5" x2="${sx + 2.8}" y2="137.5" stroke="#515a63" stroke-width="1.2"/>
            ${i === 2 ? `<circle cx="${sx}" cy="137.5" r="2" fill="none" stroke="#9fb0bd" stroke-width="0.6"/>` : ''}
          </g>
        `).join('')}
      </g>
    `
    : '';

  const ghostHolesBlock = p.ghostHolesOpacity > 0
    ? `
      <g opacity="${p.ghostHolesOpacity}">
        <!-- Faint empty plate outline where hardware used to sit -->
        <rect x="138" y="128" width="334" height="19" rx="5" fill="none" stroke="#e9e4d7" stroke-opacity="0.16" stroke-width="1" stroke-dasharray="5 5"/>
        <!-- Six subtle fading bicortical screw tracks -->
        ${[166, 206, 246, 364, 404, 444].map((sx) => `
          <g>
            <rect x="${sx - 3.6}" y="138" width="7.2" height="71" rx="3" fill="#0d1115" fill-opacity="0.46"/>
            <ellipse cx="${sx}" cy="147" rx="4.2" ry="2.2" fill="#e9e4d7" fill-opacity="0.22"/>
            <ellipse cx="${sx}" cy="204" rx="4" ry="2" fill="#e9e4d7" fill-opacity="0.18"/>
          </g>
        `).join('')}
      </g>
    `
    : '';

  const callusBlock = p.callusOpacity > 0
    ? `
      <g opacity="${p.callusOpacity}" filter="url(#soft-${uid})">
        <!-- Feathery periosteal callus cloud bridging the fracture plane -->
        <ellipse cx="305" cy="176" rx="${p.id === '02' ? 68 : 56}" ry="${p.id === '02' ? 46 : 33}" fill="url(#callus-grad-${uid})"/>
        <ellipse cx="288" cy="154" rx="42" ry="22" fill="#efe9d8" fill-opacity="${p.id === '02' ? 0.52 : 0.25}"/>
        <ellipse cx="322" cy="198" rx="46" ry="24" fill="#e6dfd0" fill-opacity="${p.id === '02' ? 0.48 : 0.22}"/>
        <path d="M 244 164 Q 272 126 306 132 Q 344 128 366 168 Q 350 220 302 224 Q 258 220 244 164 Z" fill="#e9e3d3" fill-opacity="${p.id === '02' ? 0.34 : 0.14}"/>
        <!-- Bridging mineral wisps -->
        <path d="M 270 152 Q 305 144 338 158" fill="none" stroke="#f5f1e6" stroke-width="${p.id === '02' ? 4 : 2}" stroke-opacity="0.48"/>
        <path d="M 272 198 Q 305 212 342 192" fill="none" stroke="#f5f1e6" stroke-width="${p.id === '02' ? 5 : 2}" stroke-opacity="0.44"/>
      </g>
    `
    : '';

  const gapBlock = p.gapOpacity > 0
    ? `
      <g opacity="${p.gapOpacity}">
        <!-- Sharp oblique dark fracture cleft bisecting cortex -->
        <path d="M 294 128 L 301 146 L 297 162 L 309 180 L 304 198 L 315 217 L 323 217 L 312 197 L 317 179 L 305 161 L 309 145 L 302 128 Z" fill="#07090b" opacity="0.96"/>
        <path d="M 298 130 L 305 146 L 301 162 L 313 180 L 308 198 L 319 216" fill="none" stroke="#f5f1e4" stroke-opacity="0.52" stroke-width="0.9"/>
        ${p.id === '01' ? `
          <!-- Tiny displaced cortical shard at acute stage -->
          <polygon points="315,186 325,189 321,196 311,193" fill="#e6e0d2" stroke="#07090b" stroke-width="1"/>
        ` : ''}
      </g>
    `
    : '';

  const remodelBlock = p.remodelOpacity > 0
    ? `
      <g opacity="${p.remodelOpacity}">
        <!-- Smooth continuous cortical wall restored along tibia -->
        <path d="M 248 140 Q 305 135 362 140" fill="none" stroke="#f0ebdf" stroke-width="${p.id === '04' ? 8.5 : 7}" stroke-linecap="round" stroke-opacity="0.88"/>
        <path d="M 248 212 Q 305 218 362 212" fill="none" stroke="#ebe6d8" stroke-width="${p.id === '04' ? 8.5 : 7.5}" stroke-linecap="round" stroke-opacity="0.86"/>
        ${p.id === '03' ? `<path d="M 298 147 L 306 177 L 313 206" fill="none" stroke="#181c20" stroke-width="1.3" stroke-opacity="0.34" stroke-dasharray="3 4"/>` : ''}
      </g>
    `
    : '';

  // Hand-drawn grease-pencil marks positioned clear of text stamps & edges
  let pencilMarkup = '';
  if (p.pencilType === 'gap') {
    pencilMarkup = `
      <g class="gp gp-${index}" fill="none" stroke="#f2b84b" stroke-linecap="round" stroke-linejoin="round">
        <path class="gp-draw" pathLength="1" d="M 272 178 C 266 132, 336 122, 344 176 C 349 224, 276 232, 272 178" stroke-width="2.6" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 382 96 C 358 104, 340 120, 326 142" stroke-width="2.4" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 323 128 L 325 144 L 339 138" stroke-width="2.4" stroke-dasharray="1" stroke-dashoffset="0"/>
        <text x="392" y="91" fill="#f2b84b" stroke="none" font-family="var(--mono)" font-size="11.5" font-weight="600" letter-spacing="1.2">${p.pencilCallout}</text>
        <text x="392" y="106" fill="#f2b84b" stroke="none" font-family="var(--sans)" font-size="10.5" opacity="0.78">${p.pencilSub}</text>
      </g>
    `;
  } else if (p.pencilType === 'callus') {
    pencilMarkup = `
      <g class="gp gp-${index}" fill="none" stroke="#f2b84b" stroke-linecap="round" stroke-linejoin="round">
        <path class="gp-draw" pathLength="1" d="M 238 176 C 234 114, 376 112, 374 176 C 372 234, 240 236, 238 176" stroke-width="2.4" stroke-dasharray="1" stroke-dashoffset="0" opacity="0.92"/>
        <path class="gp-draw" pathLength="1" d="M 192 94 C 216 102, 238 118, 254 136" stroke-width="2.3" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 240 132 L 256 138 L 252 121" stroke-width="2.3" stroke-dasharray="1" stroke-dashoffset="0"/>
        <text x="72" y="88" fill="#f2b84b" stroke="none" font-family="var(--mono)" font-size="11.5" font-weight="600" letter-spacing="1.2">${p.pencilCallout}</text>
        <text x="72" y="103" fill="#f2b84b" stroke="none" font-family="var(--sans)" font-size="10.5" opacity="0.78">${p.pencilSub}</text>
      </g>
    `;
  } else if (p.pencilType === 'remodel') {
    pencilMarkup = `
      <g class="gp gp-${index}" fill="none" stroke="#f2b84b" stroke-linecap="round" stroke-linejoin="round">
        <path class="gp-draw" pathLength="1" d="M 242 228 Q 305 239 368 228" stroke-width="2.4" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 382 328 C 362 310, 344 268, 330 236" stroke-width="2.2" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 326 250 L 329 234 L 343 242" stroke-width="2.2" stroke-dasharray="1" stroke-dashoffset="0"/>
        <text x="392" y="330" fill="#f2b84b" stroke="none" font-family="var(--mono)" font-size="11.5" font-weight="600" letter-spacing="1.2">${p.pencilCallout}</text>
        <text x="392" y="345" fill="#f2b84b" stroke="none" font-family="var(--sans)" font-size="10.5" opacity="0.82">${p.pencilSub}</text>
      </g>
    `;
  } else {
    pencilMarkup = `
      <g class="gp gp-${index}" fill="none" stroke="#f2b84b" stroke-linecap="round" stroke-linejoin="round">
        <path class="gp-draw" pathLength="1" d="M 134 118 L 474 118" stroke-width="2.2" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 134 112 L 134 124 M 474 112 L 474 124" stroke-width="2.2" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 304 86 L 304 114" stroke-width="2.3" stroke-dasharray="1" stroke-dashoffset="0"/>
        <path class="gp-draw" pathLength="1" d="M 296 104 L 304 115 L 312 104" stroke-width="2.3" stroke-dasharray="1" stroke-dashoffset="0"/>
        <text x="304" y="64" text-anchor="middle" fill="#f2b84b" stroke="none" font-family="var(--mono)" font-size="11.5" font-weight="600" letter-spacing="1.2">${p.pencilCallout}</text>
        <text x="304" y="79" text-anchor="middle" fill="#f2b84b" stroke="none" font-family="var(--sans)" font-size="10.5" opacity="0.78">${p.pencilSub}</text>
      </g>
    `;
  }

  return `
    <svg viewBox="0 0 610 430" xmlns="${SVG_NS}" aria-hidden="true">
      <defs>
        <radialGradient id="limb-halo-${uid}" cx="50%" cy="50%" r="54%">
          <stop offset="0%" stop-color="#c9d5de" stop-opacity="0.22"/>
          <stop offset="68%" stop-color="#8796a3" stop-opacity="0.09"/>
          <stop offset="100%" stop-color="#07090b" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="cortex-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f3efe3"/>
          <stop offset="19%" stop-color="#d5cfc0"/>
          <stop offset="32%" stop-color="#50575e"/>
          <stop offset="50%" stop-color="#363c42"/>
          <stop offset="68%" stop-color="#555c63"/>
          <stop offset="82%" stop-color="#d7d1c1"/>
          <stop offset="100%" stop-color="#f0ebde"/>
        </linearGradient>
        <linearGradient id="fibula-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e3ded0"/>
          <stop offset="45%" stop-color="#6e757c"/>
          <stop offset="100%" stop-color="#e6e0d2"/>
        </linearGradient>
        <linearGradient id="metal-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7fafc"/>
          <stop offset="50%" stop-color="#cbd5dd"/>
          <stop offset="100%" stop-color="#8c99a5"/>
        </linearGradient>
        <linearGradient id="screw-${uid}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#aab6c0"/>
          <stop offset="45%" stop-color="#f5f8fa"/>
          <stop offset="100%" stop-color="#87939e"/>
        </linearGradient>
        <radialGradient id="callus-grad-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#f2ede0" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="#ddd7c7" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#9ca6b0" stop-opacity="0"/>
        </radialGradient>
        <filter id="soft-${uid}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5.5"/>
        </filter>
      </defs>

      <!-- Subtle soft-tissue radiographic shadow -->
      <path d="M 0 112 Q 160 88 305 100 Q 450 112 610 100 L 610 340 Q 450 326 305 336 Q 160 344 0 320 Z" fill="url(#limb-halo-${uid})"/>

      <!-- Fine calibration ruler tick marks on right film margin -->
      <g stroke="#e9e4d7" stroke-opacity="0.22" stroke-width="1">
        ${Array.from({ length: 13 }, (_, i) => {
          const y = 96 + i * 20;
          const w = i % 5 === 0 ? 14 : 7;
          return `<line x1="${594 - w}" y1="${y}" x2="594" y2="${y}"/>`;
        }).join('')}
      </g>

      <!-- Tibia main diaphysis (slightly flared metaphyses at left & right) -->
      <g>
        <path
          d="M -6 122 C 62 128, 128 140, 210 141 C 280 141, 340 140, 412 141 C 482 142, 548 131, 616 120 L 616 232 C 548 220, 482 213, 412 213 C 340 214, 280 214, 210 213 C 128 212, 62 224, -6 236 Z"
          fill="url(#cortex-${uid})"
          opacity="0.96"
        />
        <!-- Crisp inner bone cortex highlights -->
        <path d="M -4 128 C 82 135, 165 144, 298 145 C 402 145, 510 140, 614 126" fill="none" stroke="#f7f3e8" stroke-opacity="0.72" stroke-width="3.2"/>
        <path d="M -4 230 C 82 219, 165 210, 298 209 C 402 209, 510 215, 614 226" fill="none" stroke="#f5f1e5" stroke-opacity="0.68" stroke-width="3.2"/>
        <!-- Subtle medullary trabecular streaks -->
        <path d="M 10 176 Q 160 172 304 176 Q 450 180 600 175" fill="none" stroke="#dfd9ca" stroke-opacity="0.1" stroke-width="22" stroke-linecap="round" filter="url(#soft-${uid})"/>
        <path d="M 28 184 Q 210 176 400 186 Q 520 184 592 178" fill="none" stroke="#f0ebde" stroke-opacity="0.09" stroke-width="10" stroke-linecap="round" filter="url(#soft-${uid})"/>
      </g>

      <!-- Callus cloud (Plate 02 bright, Plate 03 subtle) -->
      ${callusBlock}

      <!-- Smooth remodelling bridge (Plate 03 & Plate 04) -->
      ${remodelBlock}

      <!-- Fracture gap cleft (sharp in Plate 01, fading in Plate 02/03) -->
      ${gapBlock}

      <!-- Ghost screw holes when hardware is gone (Plate 04) -->
      ${ghostHolesBlock}

      <!-- Titanium compression plate & 6 cortical screws (Plates 01-03) -->
      ${hardwareBlock}

      <!-- Companion slender Fibula shaft running below the tibia -->
      <g>
        <path
          d="M -6 278 C 90 274, 210 272, 330 275 C 448 278, 536 270, 616 266 L 616 292 C 536 295, 448 302, 330 300 C 210 297, 90 299, -6 306 Z"
          fill="url(#fibula-${uid})"
          opacity="0.88"
        />
        <path d="M -4 282 C 130 278, 290 277, 614 270" fill="none" stroke="#f2ede1" stroke-opacity="0.45" stroke-width="1.8"/>
        <path d="M -4 301 C 130 296, 290 296, 614 289" fill="none" stroke="#ede7da" stroke-opacity="0.4" stroke-width="1.8"/>
      </g>

      <!-- Subtle grease-pencil annotation -->
      ${pencilMarkup}
    </svg>
  `;
}

// Build DOM plates once
const rail = document.getElementById('film-rail');
const lightbox = document.getElementById('lightbox');
const grain = document.getElementById('grain');
const railFill = document.getElementById('rail-fill');
const stageLabel = document.getElementById('stage-label');
const elapsedLabel = document.getElementById('elapsed-label');
const noteLabel = document.getElementById('note-label');
const noteCopy = document.getElementById('note-copy');
const stopEls = Array.from(document.querySelectorAll('.stop'));

grain.style.backgroundImage = `url(${makeGrainDataUrl()})`;

const plateEls = PLATES.map((p, i) => {
  const el = document.createElement('article');
  el.className = 'plate';
  el.innerHTML = `
    <div class="plate-clip" aria-hidden="true"></div>
    <span class="tick tl"></span>
    <span class="tick tr"></span>
    <span class="tick bl"></span>
    <span class="tick br"></span>
    <div class="lead-marker">L</div>
    <div class="exposure-tag">${p.kvp}</div>
    ${buildBoneSvg(p, i)}
    <div class="date-stamp">
      <span class="day">${p.day}</span>
      <span class="cal">${p.date}</span>
    </div>
    <div class="plate-index">${p.id} / 04</div>
  `;
  rail.appendChild(el);
  return el;
});

const gpPaths = plateEls.map((el) => Array.from(el.querySelectorAll('.gp-draw')));

let activeIdx = -1;

function getMetrics() {
  const vw = lightbox.clientWidth || 1208;
  const plateW = plateEls[0].offsetWidth || 610;
  const gap = 32;
  const firstCenter = plateW / 2;
  const lastCenter = (PLATES.length - 1) * (plateW + gap) + plateW / 2;
  const txStart = vw / 2 - firstCenter;
  const txEnd = vw / 2 - lastCenter;
  return { vw, plateW, gap, txStart, txEnd };
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const { vw, plateW, gap, txStart, txEnd } = getMetrics();
  const tx = txStart + (txEnd - txStart) * clamped;
  rail.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0)`;

  // Subtle grain drift gives living film feel
  const gx = ((clamped * 38) % 24) - 12;
  const gy = ((clamped * 26) % 18) - 9;
  grain.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;

  // Lightbox focus falloff & grease-pencil draw-in per plate (wide aperture illuminates pair cleanly at 50%)
  const viewCenter = vw / 2;
  plateEls.forEach((el, i) => {
    const plateCenter = tx + i * (plateW + gap) + plateW / 2;
    const dist = Math.abs(plateCenter - viewCenter);
    const focus = Math.max(0, 1 - Math.max(0, dist - 220) / (plateW * 0.72));
    const opacity = 0.28 + focus * 0.72;
    const scale = 0.94 + focus * 0.06;
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `scale(${scale.toFixed(4)})`;
    el.style.borderColor = focus > 0.45
      ? `rgba(233, 228, 215, ${(0.24 + focus * 0.34).toFixed(3)})`
      : 'rgba(233, 228, 215, 0.14)';

    // Draw grease-pencil strokes cleanly when plate enters viewing window
    const drawProgress = Math.max(0, Math.min(1, (focus - 0.12) / 0.48));
    gpPaths[i].forEach((path) => {
      path.style.strokeDashoffset = (1 - drawProgress).toFixed(3);
      path.style.opacity = Math.max(0.18, drawProgress).toFixed(3);
    });
  });

  // Timeline progress fill
  railFill.style.transform = `scaleX(${clamped.toFixed(4)})`;

  // Update active clinical stage metadata
  const idx = Math.min(PLATES.length - 1, Math.round(clamped * (PLATES.length - 1)));
  if (idx !== activeIdx) {
    activeIdx = idx;
    const info = PLATES[idx];
    stageLabel.textContent = info.stage;
    elapsedLabel.textContent = info.day.replace('WEEK ', 'WK ').replace('MONTH ', 'MO ');
    noteLabel.textContent = `Radiologist note · ${info.date}`;
    noteCopy.textContent = info.note;
    stopEls.forEach((el, j) => el.classList.toggle('is-active', j === idx));
  }
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    render(window.scrollY / max);
  }, { passive: true });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
  });
}

window.addEventListener('resize', () => render(proxy.p), { passive: true });
