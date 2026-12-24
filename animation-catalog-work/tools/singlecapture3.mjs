// Writes a copy of the quality gate in which each frame is one screenshot: the preview JPEG is
// encoded from the captured PNG by a blank page of the gate's browser after the captures, and
// VERIFY_OUT sends a run's outputs to another folder, so that the change can be rehearsed on
// real patterns without touching a verdict. The live gate (tools/verify.mjs) is not modified.
//   node singlecapture3.mjs <source verify.mjs> <destination>
// Every replacement must match exactly once, or nothing is written.
import fs from 'node:fs';

const [source, destination] = process.argv.slice(2);
if (!source || !destination) throw new Error('usage: node singlecapture3.mjs <source verify.mjs> <destination>');
let text = fs.readFileSync(source, 'utf8');
const replace = (from, to) => {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`expected exactly one match, found ${count}:\n${from}`);
  text = text.replace(from, () => to);
};

replace(
  'const decode = (buffer) => PNG.sync.read(buffer);',
  [
    '// Rehearsal mode: with VERIFY_OUT set to a folder, a run writes its previews, thumbs and',
    '// reports there, in the catalog\'s own layout below that folder, instead of into the catalog,',
    '// so that a change to this gate can be tried on real patterns without touching a verdict.',
    'const OUT = process.env.VERIFY_OUT ? path.resolve(process.env.VERIFY_OUT) : null;',
    'const output = (folder, name) => {',
    '  const file = path.join(OUT ?? ROOT, path.relative(ROOT, folder), name);',
    '  fs.mkdirSync(path.dirname(file), { recursive: true });',
    '  return file;',
    '};',
    'const decode = (buffer) => PNG.sync.read(buffer);',
  ].join('\n'),
);

replace(
  'const browser = await launchChromium(chromium, { args: BROWSER_ARGS });',
  [
    'const browser = await launchChromium(chromium, { args: BROWSER_ARGS });',
    '// A blank page of the gate\'s browser that turns each captured frame into the preview JPEG. A',
    '// pattern\'s own page is closed by the time the previews are written.',
    'const converter = await browser.newPage();',
  ].join('\n'),
);

replace('    const previews = [];\n', '');

replace(
  [
    '      const png = decode(await page.screenshot({ type: \'png\' }));',
    '      previews.push(await page.screenshot({ type: \'jpeg\', quality: 60 }));',
    '      frames.push(png);',
  ].join('\n'),
  [
    '      // One screenshot a frame. The preview the eye review reads is this same frame, encoded',
    '      // after the captures: a second screenshot taken for it used to land up to a second',
    '      // later under load, so the stills showed another moment than the gate had passed, and it',
    '      // held back the frames that followed.',
    '      frames.push(decode(await page.screenshot({ type: \'png\' })));',
  ].join('\n'),
);

replace(
  '    previews.forEach((buffer, index) => fs.writeFileSync(path.join(dir, `preview-${index}.jpg`), buffer));',
  [
    '    // The preview JPEGs are encoded from the captured frames by the blank page of the gate\'s',
    '    // browser. A frame whose encoding fails gets a fresh screenshot instead, as every preview',
    '    // used to be made.',
    '    for (const [index, frame] of frames.entries()) {',
    '      let preview = null;',
    '      if (frame) {',
    '        try {',
    '          const base64 = await converter.evaluate(async (source) => {',
    '            const image = new Image();',
    '            image.src = `data:image/png;base64,${source}`;',
    '            await image.decode();',
    '            const canvas = document.createElement(\'canvas\');',
    '            canvas.width = image.width;',
    '            canvas.height = image.height;',
    '            canvas.getContext(\'2d\').drawImage(image, 0, 0);',
    '            return canvas.toDataURL(\'image/jpeg\', 0.6).slice(\'data:image/jpeg;base64,\'.length);',
    '          }, PNG.sync.write(frame).toString(\'base64\'));',
    '          if (base64) preview = Buffer.from(base64, \'base64\');',
    '        } catch {',
    '          preview = null;',
    '        }',
    '      }',
    '      fs.writeFileSync(output(dir, `preview-${index}.jpg`), preview ?? await page.screenshot({ type: \'jpeg\', quality: 60 }));',
    '    }',
  ].join('\n'),
);

replace(
  '      if (frame) fs.writeFileSync(path.join(dir, `thumb-${index}.png`), PNG.sync.write(shrink(frame)));',
  '      if (frame) fs.writeFileSync(output(dir, `thumb-${index}.png`), PNG.sync.write(shrink(frame)));',
);

replace(
  [
    '    fs.mkdirSync(path.join(ROOT, \'reports\'), { recursive: true });',
    '    fs.writeFileSync(path.join(ROOT, \'reports\', `${pattern.id}.json`), JSON.stringify(report, null, 2) + \'\\n\');',
  ].join('\n'),
  '    fs.writeFileSync(output(path.join(ROOT, \'reports\'), `${pattern.id}.json`), JSON.stringify(report, null, 2) + \'\\n\');',
);

fs.writeFileSync(destination, text);
console.log(`wrote ${destination}`);
