import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = fs.existsSync('out') ? path.resolve('out') : path.resolve('web/out');

const ADSENSE_SCRIPT_RE =
  /<script\b[^>]*src=["']https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?[^"']*["'][^>]*><\/script>/gi;

const ADSENSE_RSC_ESCAPED_RE =
  /\[\\"\$\\",\\"script\\",null,\{\\"async\\":true,\\"src\\":\\"https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?[^"\\]*\\",\\"crossOrigin\\":\\"anonymous\\"\}\]/gi;

const ADSENSE_RSC_RAW_RE =
  /\["\$","script",null,\{"async":true,"src":"https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?[^"]*","crossOrigin":"anonymous"\}\]/gi;

const REQUIRED_VERIFICATION_META = 'name="google-adsense-account"';

/** Returns true only for indexable content-rich HTML/RSC outputs relative to web/out. */
export function isEligibleAdSenseHtml(relPosixPath) {
  const normalized = relPosixPath.replace(/^\/+/, '').replace(/\\/g, '/');
  const withoutExt = normalized.replace(/\.(html|txt)$/i, '');
  if (
    withoutExt === 'index' ||
    withoutExt === 'articles' ||
    withoutExt === 'articles/index' ||
    withoutExt === 'data-reports' ||
    withoutExt === 'data-reports/index'
  ) {
    return true;
  }
  if (
    withoutExt.startsWith('articles/') ||
    withoutExt.startsWith('author/') ||
    withoutExt.startsWith('data-reports/')
  ) {
    return true;
  }
  return false;
}

function collectExportFiles(dir, baseDir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectExportFiles(full, baseDir));
    } else if (entry.isFile() && (entry.name.endsWith('.html') || entry.name.endsWith('.txt'))) {
      results.push({
        full,
        rel: path.relative(baseDir, full).replace(/\\/g, '/'),
      });
    }
  }
  return results;
}

function stripAdsFromContent(content, isHtml) {
  let next = content.replace(ADSENSE_RSC_RAW_RE, 'null');
  if (isHtml) {
    next = next.replace(ADSENSE_SCRIPT_RE, '');
    next = next.replace(ADSENSE_RSC_ESCAPED_RE, 'null');
  }
  return next;
}

function stripNonEligibleFiles() {
  if (!fs.existsSync(OUT_DIR)) {
    throw new Error(`Static export directory not found: ${OUT_DIR}`);
  }
  const files = collectExportFiles(OUT_DIR, OUT_DIR);
  let kept = 0;
  let stripped = 0;
  const leaked = [];

  for (const file of files) {
    const isHtml = file.rel.endsWith('.html');
    const content = fs.readFileSync(file.full, 'utf8');
    if (isEligibleAdSenseHtml(file.rel)) {
      kept += 1;
      continue;
    }
    const next = stripAdsFromContent(content, isHtml);
    if (next !== content) {
      fs.writeFileSync(file.full, next, 'utf8');
      stripped += 1;
    }
    if (next.includes('adsbygoogle.js')) {
      leaked.push(file.rel);
    }
    if (isHtml && !next.includes(REQUIRED_VERIFICATION_META)) {
      console.warn(`[adsense-strip] warning: missing verification meta in ${file.rel}`);
    }
  }

  console.log(`[adsense-strip] kept=${kept} stripped=${stripped} total=${files.length}`);
  if (leaked.length > 0) {
    throw new Error(`adsbygoogle.js leaked into non-eligible files (${leaked.length}): ${leaked.slice(0, 10).join(', ')}`);
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  stripNonEligibleFiles();
}
