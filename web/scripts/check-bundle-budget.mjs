import fs from 'node:fs';
import path from 'node:path';

const MAX_INITIAL_CHUNK_KB = 260;
const MAX_INITIAL_TOTAL_JS_KB = 900;
const MAX_ANY_SINGLE_JS_KB = 960;
const MAX_TOTAL_JS_KB = 3100;
const MAX_TOTAL_CSS_KB = 240;
const MAX_HOMEPAGE_HTML_KB = 200;

const outRoot = path.resolve(process.cwd(), 'out');
const staticRoot = path.resolve(outRoot, '_next', 'static');
const indexHtml = path.resolve(outRoot, 'index.html');
if (!fs.existsSync(staticRoot) || !fs.existsSync(indexHtml)) {
  console.error(`Bundle budget check failed: missing ${staticRoot}. Run 'npm run build' first.`);
  process.exit(1);
}

const jsFiles = [];
const cssFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) jsFiles.push({ name: entry.name, full, kb: fs.statSync(full).size / 1024 });
    else if (entry.name.endsWith('.css')) cssFiles.push({ name: entry.name, full, kb: fs.statSync(full).size / 1024 });
  }
}

walk(staticRoot);

const htmlText = fs.readFileSync(indexHtml, 'utf8');
const initialNames = new Set(Array.from(htmlText.matchAll(/\/_next\/static\/chunks\/([^"]+\.js)/g), (m) => m[1]));
const initialJs = jsFiles.filter((f) => initialNames.has(f.name));
const initialJsKb = initialJs.reduce((acc, f) => acc + f.kb, 0);
const maxInitial = initialJs.reduce((best, f) => (f.kb > best.kb ? f : best), { name: 'none', kb: 0 });
const totalJsKb = jsFiles.reduce((acc, f) => acc + f.kb, 0);
const maxJs = jsFiles.reduce((best, f) => (f.kb > best.kb ? f : best), { name: 'none', kb: 0 });
const totalCssKb = cssFiles.reduce((acc, f) => acc + f.kb, 0);
const indexHtmlKb = fs.statSync(indexHtml).size / 1024;
const hasEcharts = jsFiles.some((f) => fs.readFileSync(f.full, 'utf8').includes('echarts'));

console.log(
  `[BUDGET] Initial JS (${initialJs.length} chunks): total=${initialJsKb.toFixed(1)}KB (limit ${MAX_INITIAL_TOTAL_JS_KB}KB), max=${maxInitial.kb.toFixed(1)}KB (${maxInitial.name}, limit ${MAX_INITIAL_CHUNK_KB}KB)`,
);
console.log(
  `[BUDGET] Total JS (${jsFiles.length} chunks incl. lazy): total=${totalJsKb.toFixed(1)}KB (limit ${MAX_TOTAL_JS_KB}KB), max=${maxJs.kb.toFixed(1)}KB (${maxJs.name}, limit ${MAX_ANY_SINGLE_JS_KB}KB)`,
);
console.log(`[BUDGET] CSS: total=${totalCssKb.toFixed(1)}KB (limit ${MAX_TOTAL_CSS_KB}KB), index.html=${indexHtmlKb.toFixed(1)}KB (limit ${MAX_HOMEPAGE_HTML_KB}KB)`);

const failures = [];
if (maxInitial.kb > MAX_INITIAL_CHUNK_KB) failures.push(`Initial chunk ${maxInitial.name} (${maxInitial.kb.toFixed(1)}KB) exceeds ${MAX_INITIAL_CHUNK_KB}KB`);
if (initialJsKb > MAX_INITIAL_TOTAL_JS_KB) failures.push(`Total initial JS (${initialJsKb.toFixed(1)}KB) exceeds ${MAX_INITIAL_TOTAL_JS_KB}KB`);
if (maxJs.kb > MAX_ANY_SINGLE_JS_KB) failures.push(`Largest JS chunk ${maxJs.name} (${maxJs.kb.toFixed(1)}KB) exceeds ${MAX_ANY_SINGLE_JS_KB}KB`);
if (totalJsKb > MAX_TOTAL_JS_KB) failures.push(`Total JS (${totalJsKb.toFixed(1)}KB) exceeds ${MAX_TOTAL_JS_KB}KB`);
if (totalCssKb > MAX_TOTAL_CSS_KB) failures.push(`Total CSS (${totalCssKb.toFixed(1)}KB) exceeds ${MAX_TOTAL_CSS_KB}KB`);
if (indexHtmlKb > MAX_HOMEPAGE_HTML_KB) failures.push(`Homepage HTML (${indexHtmlKb.toFixed(1)}KB) exceeds ${MAX_HOMEPAGE_HTML_KB}KB`);
if (hasEcharts) failures.push('Forbidden legacy echarts bundle found in output chunks');

if (failures.length > 0) {
  console.error('[BUDGET_FAILED]\n' + failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log('[BUDGET_PASSED]');
