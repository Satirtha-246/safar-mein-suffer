import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('dist');
const MAX_SHELL_GZIP_KB = 150;
const MAX_LAZY_3D_GZIP_KB = 280;

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

let shellGzip = 0;
let lazy3dGzip = 0;
let streamedRaw = 0;
let streamedCount = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else {
      const buf = fs.readFileSync(fullPath);
      const rel = path.relative(DIST_DIR, fullPath);
      const isStreamed =
        rel.startsWith(`assets${path.sep}models${path.sep}`) ||
        rel.startsWith(`assets${path.sep}characters${path.sep}`) ||
        rel.startsWith(`assets${path.sep}animations${path.sep}`) ||
        rel.startsWith(`assets${path.sep}textures${path.sep}`) ||
        rel.startsWith(`assets${path.sep}hdri${path.sep}`) ||
        rel.startsWith(`assets${path.sep}draco${path.sep}`) ||
        rel.includes('draco_');
      if (isStreamed) {
        streamedRaw += buf.length;
        streamedCount += 1;
        continue;
      }

      const gz = zlib.gzipSync(buf);
      const isLazy3D =
        rel.includes('worldScene') || rel.includes('darjeelingScene') || rel.includes('three');
      if (isLazy3D) {
        lazy3dGzip += gz.length;
      } else {
        shellGzip += gz.length;
      }
      const tag = isLazy3D ? '[lazy-3d]' : '[shell]  ';
      console.log(
        `  ${tag} ${rel}: ${(buf.length / 1024).toFixed(2)} KB raw (${(gz.length / 1024).toFixed(2)} KB gz)`
      );
    }
  }
}

walk(DIST_DIR);
const shellKb = shellGzip / 1024;
const lazyKb = lazy3dGzip / 1024;
console.log(`Initial shell: ${shellKb.toFixed(2)} KB gz (budget ${MAX_SHELL_GZIP_KB} KB gz)`);
if (lazyKb > 0) {
  console.log(`Lazy 3D chunk: ${lazyKb.toFixed(2)} KB gz (budget ${MAX_LAZY_3D_GZIP_KB} KB gz)`);
}
if (streamedCount > 0) {
  console.log(
    `Streamed 3D assets (on-demand per zone): ${streamedCount} files, ${(streamedRaw / 1024 / 1024).toFixed(2)} MB raw`
  );
}

if (shellKb > MAX_SHELL_GZIP_KB) {
  console.error(`Shell budget exceeded: ${shellKb.toFixed(2)} KB gz > ${MAX_SHELL_GZIP_KB} KB gz`);
  process.exit(1);
}
if (lazyKb > MAX_LAZY_3D_GZIP_KB) {
  console.error(
    `Lazy 3D budget exceeded: ${lazyKb.toFixed(2)} KB gz > ${MAX_LAZY_3D_GZIP_KB} KB gz`
  );
  process.exit(1);
}

console.log('Bundle size budgets OK!');
