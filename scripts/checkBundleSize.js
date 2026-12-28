import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('dist');
const MAX_TOTAL_GZIP_KB = 150;

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

let totalRaw = 0;
let totalGzip = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else {
      const buf = fs.readFileSync(fullPath);
      const gz = zlib.gzipSync(buf);
      totalRaw += buf.length;
      totalGzip += gz.length;
      const rel = path.relative(DIST_DIR, fullPath);
      console.log(
        `  ${rel}: ${(buf.length / 1024).toFixed(2)} KB raw (${(gz.length / 1024).toFixed(2)} KB gz)`
      );
    }
  }
}

walk(DIST_DIR);
const totalGzipKb = totalGzip / 1024;
console.log(`Total dist: ${(totalRaw / 1024).toFixed(2)} KB raw (${totalGzipKb.toFixed(2)} KB gz)`);

if (totalGzipKb > MAX_TOTAL_GZIP_KB) {
  console.error(
    `Bundle budget exceeded: ${totalGzipKb.toFixed(2)} KB gz > ${MAX_TOTAL_GZIP_KB} KB gz`
  );
  process.exit(1);
}

console.log(`Bundle size OK (under ${MAX_TOTAL_GZIP_KB} KB gz budget).`);
