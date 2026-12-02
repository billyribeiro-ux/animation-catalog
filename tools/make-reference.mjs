#!/usr/bin/env node
// Rewrites REFERENCE.md: three patterns that pass the gate, reproduced in full, so an author
// reads one file instead of nine. Run after changing one of the three.
//   node tools/make-reference.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const picks = [
  ['scroll/camera-spline', 'three.js scene driven by a scrubbed ScrollTrigger timeline, captions and a progress rail'],
  ['text/line-mask-reveal', 'SplitText lines revealed through masks, editorial typography'],
  ['canvas/terminal', 'pure canvas 2D driven by a clock, no library'],
];
let out = '# Reference patterns\n\nThree patterns that pass the gate, reproduced in full. Match their structure, their tunables block and the way `pattern.json` describes them. Their live pages and captured frames are in the same folders under `patterns/`.\n';
for (const [dir, note] of picks) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'patterns', dir, 'pattern.json'), 'utf8'));
  out += `\n## ${picks.findIndex(([pick]) => pick === dir) + 1}. \`${meta.id ?? dir.replace('/', '.')}\` — ${note}\n\nFolder: \`patterns/${dir}/\`\n`;
  for (const file of ['pattern.json', 'index.html', 'main.js']) {
    const language = { '.json': 'json', '.html': 'html', '.js': 'js' }[path.extname(file)];
    out += `\n### \`${file}\`\n\n\`\`\`${language}\n${fs.readFileSync(path.join(ROOT, 'patterns', dir, file), 'utf8').trimEnd()}\n\`\`\`\n`;
  }
}
fs.writeFileSync(path.join(ROOT, 'REFERENCE.md'), out);
console.log(`REFERENCE.md: ${out.split('\n').length} lines`);
