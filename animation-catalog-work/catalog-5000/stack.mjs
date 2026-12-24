// Lay patterns' three gate frames into one PDF, a page a frame, so one read shows them whole.
// Usage: node stack.mjs <out.pdf> <category.name> [<category.name> ...]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = '/Users/billyribeiro/clones/animation-catalog/patterns';
const [out, ...ids] = process.argv.slice(2);
const jpegSize = (b) => {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no SOF marker');
};
const imgs = [];
for (const id of ids) for (const n of [0, 1, 2]) {
  const b = fs.readFileSync(path.join(ROOT, ...id.split('.'), `preview-${n}.jpg`));
  imgs.push({ b, ...jpegSize(b) });
}
const objs = [];
objs[1] = Buffer.from('<< /Type /Catalog /Pages 2 0 R >>');
objs[2] = Buffer.from(`<< /Type /Pages /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${imgs.length} >>`);
imgs.forEach((im, i) => {
  const page = 3 + i * 3;
  const cs = `q ${im.w} 0 0 ${im.h} 0 0 cm /Im0 Do Q`;
  objs[page] = Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${im.w} ${im.h}] /Resources << /XObject << /Im0 ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>`);
  objs[page + 1] = Buffer.from(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  objs[page + 2] = Buffer.concat([
    Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.b.length} >>\nstream\n`),
    im.b,
    Buffer.from('\nendstream'),
  ]);
});
let pdf = Buffer.from('%PDF-1.4\n');
const offsets = [];
for (let n = 1; n < objs.length; n++) {
  offsets[n] = pdf.length;
  pdf = Buffer.concat([pdf, Buffer.from(`${n} 0 obj\n`), objs[n], Buffer.from('\nendobj\n')]);
}
const xref = pdf.length;
let x = `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
for (let n = 1; n < objs.length; n++) x += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
x += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync(out, Buffer.concat([pdf, Buffer.from(x)]));
console.log(`${out}: ${imgs.length} pages, ${imgs[0].w}x${imgs[0].h}, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
