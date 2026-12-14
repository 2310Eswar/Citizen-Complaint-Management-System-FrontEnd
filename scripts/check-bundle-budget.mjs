import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const distDir = path.resolve(process.cwd(), 'dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('Missing dist/index.html — run vite build first.');
  process.exit(1);
}

const html = fs.readFileSync(indexPath, 'utf8');
const scriptMatches = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
const preloadMatches = [...html.matchAll(/rel="modulepreload"[^>]+href="([^"]+\.js)"/g)].map((m) => m[1]);
const entryFiles = Array.from(new Set([...scriptMatches, ...preloadMatches]));

let totalEntryGzip = 0;
console.log('=== Initial JS Chunks (from index.html) ===');
for (const rel of entryFiles) {
  const full = path.join(distDir, rel.replace(/^\//, ''));
  const raw = fs.readFileSync(full);
  const gz = zlib.gzipSync(raw).length;
  totalEntryGzip += gz;
  console.log(`  ${rel}: ${(raw.length / 1024).toFixed(2)} KB raw | ${(gz / 1024).toFixed(2)} KB gzip`);
}

const assetsDir = path.join(distDir, 'assets');
const fontFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.woff2') || f.endsWith('.woff'));
let totalFontBytes = 0;
let latinFontBytes = 0;
for (const f of fontFiles) {
  const size = fs.statSync(path.join(assetsDir, f)).size;
  totalFontBytes += size;
  if (f.includes('plus-jakarta-sans-latin-wght')) {
    latinFontBytes += size;
  }
}

console.log(`Initial JS gzipped total: ${(totalEntryGzip / 1024).toFixed(2)} KB (budget: 180.00 KB)`);
console.log(`Critical Latin woff2: ${(latinFontBytes / 1024).toFixed(2)} KB`);
console.log(`All bundled font files: ${(totalFontBytes / 1024).toFixed(2)} KB across ${fontFiles.length} files`);

if (totalEntryGzip > 180 * 1024) {
  console.error(`FAIL: Initial JS gzipped (${(totalEntryGzip / 1024).toFixed(2)} KB) exceeds 180 KB budget.`);
  process.exit(1);
}
console.log('PASS: Initial JS gzipped is within 180 KB budget.');
