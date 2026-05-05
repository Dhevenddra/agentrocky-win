// Phase 8: build/icon.ico from src/renderer/sprite/assets/sprites/stand.png.
// Run via `npm run icon` (added in package.json). Idempotent — overwrites
// the .ico in place each time.
//
// `stand.png` is only 80×80, so the largest sub-frame in the .ico is 80×80
// and Windows will upscale for any larger surface. Acceptable for v1; a
// future polish pass should hand-author a 256×256 variant of the art.

const fs = require('node:fs');
const path = require('node:path');
const pngToIco = require('png-to-ico').default;

const src = path.resolve(__dirname, '..', 'src', 'renderer', 'sprite', 'assets', 'sprites', 'stand.png');
const outDir = path.resolve(__dirname, '..', 'build');
const out = path.join(outDir, 'icon.ico');

fs.mkdirSync(outDir, { recursive: true });

pngToIco(src)
  .then((buf) => {
    fs.writeFileSync(out, buf);
    console.log(`wrote ${out} (${buf.length} bytes)`);
  })
  .catch((err) => {
    console.error('icon generation failed:', err);
    process.exit(1);
  });
