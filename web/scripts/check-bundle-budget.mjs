import fs from 'node:fs';
import path from 'node:path';

const MAX_SINGLE_JS_KB = 1050;
const MAX_TOTAL_JS_KB = 3800;
const MAX_TOTAL_CSS_KB = 260;

const staticRoot = path.resolve(process.cwd(), 'out', '_next', 'static');
if (!fs.existsSync(staticRoot)) {
  console.error(`Bundle budget check failed: missing ${staticRoot}. Run 'npm run build' first.`);
  process.exit(1);
}

const jsFiles = [];
const cssFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.name.endsWith('.js')) {
      jsFiles.push({ name: entry.name, kb: fs.statSync(full).size / 1024 });
    } else if (entry.name.endsWith('.css')) {
      cssFiles.push({ name: entry.name, kb: fs.statSync(full).size / 1024 });
    }
  }
}

walk(staticRoot);

const totalJsKb = jsFiles.reduce((acc, f) => acc + f.kb, 0);
const maxJs = jsFiles.reduce((best, f) => (f.kb > best.kb ? f : best), { name: 'none', kb: 0 });
const totalCssKb = cssFiles.reduce((acc, f) => acc + f.kb, 0);

console.log(
  `[BUDGET] JS: ${jsFiles.length} files, total=${totalJsKb.toFixed(1)}KB (limit ${MAX_TOTAL_JS_KB}KB), max=${maxJs.kb.toFixed(1)}KB (${maxJs.name}, limit ${MAX_SINGLE_JS_KB}KB)`,
);
console.log(
  `[BUDGET] CSS: ${cssFiles.length} files, total=${totalCssKb.toFixed(1)}KB (limit ${MAX_TOTAL_CSS_KB}KB)`,
);

const failures = [];
if (maxJs.kb > MAX_SINGLE_JS_KB) {
  failures.push(`Largest JS chunk ${maxJs.name} (${maxJs.kb.toFixed(1)}KB) exceeds ${MAX_SINGLE_JS_KB}KB`);
}
if (totalJsKb > MAX_TOTAL_JS_KB) {
  failures.push(`Total JS (${totalJsKb.toFixed(1)}KB) exceeds ${MAX_TOTAL_JS_KB}KB`);
}
if (totalCssKb > MAX_TOTAL_CSS_KB) {
  failures.push(`Total CSS (${totalCssKb.toFixed(1)}KB) exceeds ${MAX_TOTAL_CSS_KB}KB`);
}

if (failures.length > 0) {
  console.error('[BUDGET_FAILED]\n' + failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log('[BUDGET_PASSED]');
